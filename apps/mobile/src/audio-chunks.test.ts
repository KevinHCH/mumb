import { describe, expect, test } from "bun:test";
import { AUDIO_CHUNK_BYTES, AudioChunkAssembler, buildAudioMessages } from "./audio-chunks";

describe("AudioChunkAssembler & buildAudioMessages", () => {
  test("sends clips <= AUDIO_CHUNK_BYTES as a single audio message", () => {
    const pcm = new Uint8Array(1024);
    pcm.fill(42);
    const msgs = buildAudioMessages(pcm, {
      id: "clip1",
      sampleRate: 16000,
      language: "es",
      cleanup: true,
    });
    expect(msgs.length).toBe(1);
    expect(msgs[0]!.kind).toBe("audio");

    const assembler = new AudioChunkAssembler();
    const out = assembler.ingest("dev_1", msgs[0] as Extract<(typeof msgs)[number], { kind: "audio" }>);
    expect(out).not.toBeNull();
    expect(out!.pcmBytes).toEqual(pcm);
    expect(out!.language).toBe("es");
  });

  test("splits long clips into audio_chunk frames and reassembles out-of-order", () => {
    const totalLen = AUDIO_CHUNK_BYTES * 2 + 1234;
    const pcm = new Uint8Array(totalLen);
    for (let i = 0; i < totalLen; i++) {
      pcm[i] = i & 0xff;
    }

    const msgs = buildAudioMessages(pcm, {
      id: "long1",
      sampleRate: 16000,
      language: "en",
      cleanup: false,
      paste: false,
    });
    expect(msgs.length).toBe(3);
    expect(msgs.every((m) => m.kind === "audio_chunk")).toBe(true);

    const assembler = new AudioChunkAssembler();
    // Deliver out of order + with a duplicate chunk
    const c2 = msgs[2] as Extract<(typeof msgs)[number], { kind: "audio_chunk" }>;
    const c0 = msgs[0] as Extract<(typeof msgs)[number], { kind: "audio_chunk" }>;
    const c1 = msgs[1] as Extract<(typeof msgs)[number], { kind: "audio_chunk" }>;

    expect(assembler.ingest("dev_1", c2)).toBeNull();
    expect(assembler.ingest("dev_1", c0)).toBeNull();
    expect(assembler.ingest("dev_1", c0)).toBeNull(); // duplicate ignored
    const assembled = assembler.ingest("dev_1", c1);
    expect(assembled).not.toBeNull();
    expect(assembled!.id).toBe("long1");
    expect(assembled!.pcmBytes.byteLength).toBe(totalLen);
    expect(assembled!.pcmBytes).toEqual(pcm);
    expect(assembled!.language).toBe("en");
    expect(assembled!.cleanup).toBe(false);
  });
});
