import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ensureSubvoxDir, SUBVOX_DIR } from "./state";

export interface AudioStats {
  durationSec: number;
  floorDb: number;
  speechDb: number;
  peakDb: number;
  snrDb: number;
  wavPath: string;
}

export function saveAndAnalyzePcm16(
  pcmBytes: Uint8Array,
  sampleRate: number,
  persist = true,
): AudioStats {
  const sampleCount = Math.floor(pcmBytes.byteLength / 2);
  const view = new DataView(pcmBytes.buffer, pcmBytes.byteOffset, sampleCount * 2);
  const samples = new Float64Array(sampleCount);

  let peak = 1e-12;
  for (let i = 0; i < sampleCount; i++) {
    const s = view.getInt16(i * 2, true) / 32768.0;
    samples[i] = s;
    const a = Math.abs(s);
    if (a > peak) peak = a;
  }

  const frameSize = Math.max(1, Math.floor(sampleRate * 0.05));
  const numFrames = Math.floor(sampleCount / frameSize);
  const frameDbs: number[] = [];

  for (let f = 0; f < numFrames; f++) {
    let sumSq = 0;
    const base = f * frameSize;
    for (let i = 0; i < frameSize; i++) {
      const s = samples[base + i]!;
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / frameSize + 1e-12);
    frameDbs.push(20 * Math.log10(rms));
  }

  frameDbs.sort((a, b) => a - b);
  const pct = (p: number) =>
    frameDbs.length === 0
      ? -120
      : frameDbs[Math.min(frameDbs.length - 1, Math.floor(frameDbs.length * p))]!;

  const floorDb = pct(0.15);
  const speechDb = pct(0.9);
  const peakDb = 20 * Math.log10(peak);

  const wavPath = join(SUBVOX_DIR, "last_phone.wav");
  if (persist) {
    ensureSubvoxDir();
    writeWav16(wavPath, pcmBytes.subarray(0, sampleCount * 2), sampleRate);
  }

  return {
    durationSec: sampleCount / sampleRate,
    floorDb,
    speechDb,
    peakDb,
    snrDb: speechDb - floorDb,
    wavPath,
  };
}

function writeWav16(path: string, pcmData: Uint8Array, sampleRate: number): void {
  const header = new ArrayBuffer(44);
  const v = new DataView(header);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  v.setUint32(4, 36 + pcmData.byteLength, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  v.setUint32(16, 16, true); // PCM chunk size
  v.setUint16(20, 1, true); // PCM format
  v.setUint16(22, 1, true); // Mono
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true); // Byte rate
  v.setUint16(32, 2, true); // Block align
  v.setUint16(34, 16, true); // Bits per sample
  writeStr(36, "data");
  v.setUint32(40, pcmData.byteLength, true);

  const wav = new Uint8Array(44 + pcmData.byteLength);
  wav.set(new Uint8Array(header), 0);
  wav.set(pcmData, 44);
  writeFileSync(path, wav);
}
