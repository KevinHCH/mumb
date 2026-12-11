/**
 * Pure-TypeScript DSP chain tuned for whispered speech (16 kHz mono):
 *   1. DC offset removal
 *   2. 4th-order high-pass filter @ 180 Hz (cuts breath thumps, handling noise, 50/60 Hz hum)
 *   3. 2nd-order bandpass presence lift @ 1.2 - 5.5 kHz (whispered formants & consonants)
 *   4. RMS normalization + soft tanh limiter (lifts faint whispers without harsh clipping)
 */

interface BiquadCoeffs {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

function highpassBiquad(fc: number, fs: number, q = Math.SQRT1_2): BiquadCoeffs {
  const w0 = (2 * Math.PI * fc) / fs;
  const cos = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const a0 = 1 + alpha;
  return {
    b0: (1 + cos) / 2 / a0,
    b1: -(1 + cos) / a0,
    b2: (1 + cos) / 2 / a0,
    a1: (-2 * cos) / a0,
    a2: (1 - alpha) / a0,
  };
}

function bandpassBiquad(fLow: number, fHigh: number, fs: number): BiquadCoeffs {
  const f0 = Math.sqrt(fLow * fHigh);
  const bw = fHigh - fLow;
  const q = f0 / bw;
  const w0 = (2 * Math.PI * f0) / fs;
  const cos = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const a0 = 1 + alpha;
  return {
    b0: alpha / a0,
    b1: 0,
    b2: -alpha / a0,
    a1: (-2 * cos) / a0,
    a2: (1 - alpha) / a0,
  };
}

function applyBiquad(input: Float64Array, c: BiquadCoeffs): Float64Array {
  const out = new Float64Array(input.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x0 = input[i]!;
    const y0 = c.b0 * x0 + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    out[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
  return out;
}

/** Zero-phase forward-backward filter (like scipy sosfiltfilt) for crisp transients. */
function filtfiltBiquad(input: Float64Array, c: BiquadCoeffs): Float64Array {
  const fwd = applyBiquad(input, c);
  fwd.reverse();
  const rev = applyBiquad(fwd, c);
  rev.reverse();
  return rev;
}

export function enhanceWhisperPcm16(pcmBytes: Uint8Array, sampleRate: number): Uint8Array {
  const sampleCount = Math.floor(pcmBytes.byteLength / 2);
  if (sampleCount === 0) return pcmBytes;

  const view = new DataView(pcmBytes.buffer, pcmBytes.byteOffset, sampleCount * 2);
  const x = new Float64Array(sampleCount);

  // 1. Convert to float & remove DC offset
  let mean = 0;
  for (let i = 0; i < sampleCount; i++) {
    const s = view.getInt16(i * 2, true) / 32768.0;
    x[i] = s;
    mean += s;
  }
  mean /= sampleCount;
  for (let i = 0; i < sampleCount; i++) x[i] = x[i]! - mean;

  // 2. High-pass @ 180 Hz (zero-phase 4th-order via forward-backward 2nd-order)
  let y = filtfiltBiquad(x, highpassBiquad(180, sampleRate));

  // 3. Gentle presence boost in 1.2 - 5.5 kHz (clamped safely below Nyquist)
  const hiCut = Math.min(5500, sampleRate * 0.44);
  if (hiCut > 1400) {
    const presence = filtfiltBiquad(y, bandpassBiquad(1200, hiCut, sampleRate));
    for (let i = 0; i < sampleCount; i++) {
      y[i] = y[i]! + 0.55 * presence[i]!;
    }
  }

  // 4. RMS lift + soft tanh limiter + -1 dBFS ceiling
  let sumSq = 0;
  for (let i = 0; i < sampleCount; i++) sumSq += y[i]! * y[i]!;
  const rms = Math.sqrt(sumSq / sampleCount + 1e-12);
  const gain = Math.min(0.09 / rms, 40.0);

  let peak = 1e-12;
  for (let i = 0; i < sampleCount; i++) {
    const v = Math.tanh(y[i]! * gain * 1.2) / 1.2;
    y[i] = v;
    const a = Math.abs(v);
    if (a > peak) peak = a;
  }

  const norm = peak > 0.89 ? 0.89 / peak : 1.0;
  const outBuf = new ArrayBuffer(sampleCount * 2);
  const outView = new DataView(outBuf);
  for (let i = 0; i < sampleCount; i++) {
    const clamped = Math.max(-1, Math.min(1, y[i]! * norm));
    outView.setInt16(i * 2, Math.round(clamped * 32767), true);
  }
  return new Uint8Array(outBuf);
}

export function encodeWav16(pcmBytes: Uint8Array, sampleRate: number): Uint8Array {
  const sampleCount = Math.floor(pcmBytes.byteLength / 2);
  const dataLen = sampleCount * 2;
  const header = new ArrayBuffer(44);
  const v = new DataView(header);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  v.setUint32(4, 36 + dataLen, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // Mono
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  writeStr(36, "data");
  v.setUint32(40, dataLen, true);

  const wav = new Uint8Array(44 + dataLen);
  wav.set(new Uint8Array(header), 0);
  wav.set(pcmBytes.subarray(0, dataLen), 44);
  return wav;
}
