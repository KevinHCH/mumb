export const MAX_AUDIO_BYTES = 4 * 1024 * 1024; // 4 MB

/**
 * Estimates audio duration in seconds from a WAV header when valid,
 * falling back to 16 kHz mono 16-bit PCM byte-rate estimation.
 */
export function estimateAudioDurationSec(buf: ArrayBuffer): number {
  const byteLen = buf.byteLength;
  if (byteLen <= 44) return 1;

  const view = new DataView(buf);
  const riff =
    view.getUint8(0) === 0x52 &&
    view.getUint8(1) === 0x49 &&
    view.getUint8(2) === 0x46 &&
    view.getUint8(3) === 0x46;
  const wave =
    view.getUint8(8) === 0x57 &&
    view.getUint8(9) === 0x41 &&
    view.getUint8(10) === 0x56 &&
    view.getUint8(11) === 0x45;

  if (riff && wave) {
    const byteRate = view.getUint32(28, true);
    if (byteRate > 0) {
      const dataBytes = Math.max(0, byteLen - 44);
      return Math.max(1, Math.ceil(dataBytes / byteRate));
    }
  }

  // Fallback for non-WAV compressed audio (~16 KB/s conservative estimate)
  return Math.max(1, Math.ceil(byteLen / 32000));
}

export function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(bytes.length, i + chunkSize));
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}
