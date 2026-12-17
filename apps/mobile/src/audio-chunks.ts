import { fromBase64Url, toBase64Url, type ClientToHostMessage } from "@mumb/protocol";

// Keep every encrypted WebSocket frame well under Cloudflare Workers' 1 MiB message limit.
export const AUDIO_CHUNK_BYTES = 240 * 1024; // ~7.5 s of 16 kHz mono PCM16 (~320 KB base64)
const MAX_AUDIO_CHUNKS = 64;
const ASSEMBLY_TTL_MS = 60_000;

export interface AudioTransferOptions {
  id: string;
  sampleRate: number;
  language?: "auto" | "es" | "en";
  autoEnter?: boolean;
  cleanup?: boolean;
  paste?: boolean;
}

export function buildAudioMessages(
  pcmBytes: Uint8Array,
  opts: AudioTransferOptions,
): ClientToHostMessage[] {
  if (pcmBytes.byteLength <= AUDIO_CHUNK_BYTES) {
    return [
      {
        kind: "audio",
        id: opts.id,
        sampleRate: opts.sampleRate,
        pcm16Base64: toBase64Url(pcmBytes),
        language: opts.language,
        autoEnter: opts.autoEnter,
        cleanup: opts.cleanup,
        paste: opts.paste,
      },
    ];
  }

  const total = Math.ceil(pcmBytes.byteLength / AUDIO_CHUNK_BYTES);
  const frames: ClientToHostMessage[] = [];
  for (let index = 0; index < total; index++) {
    const start = index * AUDIO_CHUNK_BYTES;
    const end = Math.min(pcmBytes.byteLength, start + AUDIO_CHUNK_BYTES);
    frames.push({
      kind: "audio_chunk",
      id: opts.id,
      index,
      total,
      sampleRate: opts.sampleRate,
      pcm16Base64: toBase64Url(pcmBytes.subarray(start, end)),
      language: opts.language,
      autoEnter: opts.autoEnter,
      cleanup: opts.cleanup,
      paste: opts.paste,
    });
  }
  return frames;
}

interface PendingAssembly {
  total: number;
  received: number;
  chunks: Array<Uint8Array | undefined>;
  sampleRate: number;
  language?: "auto" | "es" | "en";
  autoEnter?: boolean;
  cleanup?: boolean;
  paste?: boolean;
  createdAt: number;
}

export interface AssembledAudio {
  id: string;
  pcmBytes: Uint8Array;
  sampleRate: number;
  language?: "auto" | "es" | "en";
  autoEnter?: boolean;
  cleanup?: boolean;
  paste?: boolean;
}

export class AudioChunkAssembler {
  private pending = new Map<string, PendingAssembly>();

  ingest(
    deviceId: string,
    msg: Extract<ClientToHostMessage, { kind: "audio" | "audio_chunk" }>,
    now = Date.now(),
  ): AssembledAudio | null {
    if (msg.kind === "audio") {
      return {
        id: msg.id,
        pcmBytes: fromBase64Url(msg.pcm16Base64),
        sampleRate: msg.sampleRate,
        language: msg.language,
        autoEnter: msg.autoEnter,
        cleanup: msg.cleanup,
        paste: msg.paste,
      };
    }

    for (const [k, v] of this.pending) {
      if (now - v.createdAt > ASSEMBLY_TTL_MS) this.pending.delete(k);
    }

    if (
      msg.total < 1 ||
      msg.total > MAX_AUDIO_CHUNKS ||
      msg.index < 0 ||
      msg.index >= msg.total
    ) {
      return null;
    }

    const key = `${deviceId}:${msg.id}`;
    let entry = this.pending.get(key);
    if (!entry || entry.total !== msg.total) {
      entry = {
        total: msg.total,
        received: 0,
        chunks: new Array(msg.total),
        sampleRate: msg.sampleRate,
        language: msg.language,
        autoEnter: msg.autoEnter,
        cleanup: msg.cleanup,
        paste: msg.paste,
        createdAt: now,
      };
      this.pending.set(key, entry);
    }

    if (!entry.chunks[msg.index]) {
      entry.chunks[msg.index] = fromBase64Url(msg.pcm16Base64);
      entry.received++;
    }

    if (entry.received < entry.total) {
      return null;
    }

    this.pending.delete(key);
    const totalBytes = entry.chunks.reduce((acc, c) => acc + (c?.byteLength ?? 0), 0);
    const pcmBytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of entry.chunks) {
      if (!chunk) return null;
      pcmBytes.set(chunk, offset);
      offset += chunk.byteLength;
    }

    return {
      id: msg.id,
      pcmBytes,
      sampleRate: entry.sampleRate,
      language: entry.language,
      autoEnter: entry.autoEnter,
      cleanup: entry.cleanup,
      paste: entry.paste,
    };
  }
}
