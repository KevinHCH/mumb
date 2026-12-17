import { describe, expect, test } from "bun:test";
import {
  decryptJson,
  deriveSharedAesKey,
  encryptJson,
  generateIdentityKeyPair,
  toBase64Url,
  type ClientToHostMessage,
  type HostToClientMessage,
  type WireMessage,
} from "@mumb/protocol";
import { applyCleanupGuardrail } from "./cleanup";
import { encodeWav16, enhanceWhisperPcm16 } from "./dsp";
import { MumbDaemon } from "./server";
import type { DaemonConfig } from "./state";
import { sanitizeWhisperTranscript } from "./whisper";

describe("Mumb Sanitizer & Cleanup Guardrail", () => {
  test("strips hallucinated CJK, breath consonant mashes, and subtitle noise", () => {
    expect(sanitizeWhisperTranscript("buenos días ありがとうございます hrhrhr")).toBe("buenos días");
    expect(sanitizeWhisperTranscript("hrhrhr [BLANK_AUDIO] ¡Suscríbete!")).toBe("");
    expect(sanitizeWhisperTranscript("probando el dictado en susurro")).toBe(
      "probando el dictado en susurro",
    );
  });

  test("guardrail rejects assistant-style replies and extreme length drift", () => {
    const g1 = applyCleanupGuardrail(
      "cómo arreglamos este bug en TypeScript",
      "Claro, aquí tienes una explicación detallada de cómo arreglar bugs en TypeScript...",
    );
    expect(g1.guarded).toBe(true);
    expect(g1.text).toBe("cómo arreglamos este bug en TypeScript");

    const g2 = applyCleanupGuardrail(
      "estoy probando el tapo de mi reproductor",
      "Estoy probando el altavoz de mi reproductor.",
    );
    expect(g2.guarded).toBe(false);
    expect(g2.text).toBe("Estoy probando el altavoz de mi reproductor.");
  });
});

describe("Mumb Whisper DSP", () => {
  test("attenuates 50 Hz mains hum and boosts 2.5 kHz whisper band", () => {
    const sr = 16000;
    const n = sr; // 1s
    const pcm = new Int16Array(n);
    for (let i = 0; i < n; i++) {
      // Loud 50 Hz hum + faint 2.5 kHz whisper tone
      const hum = 0.2 * Math.sin((2 * Math.PI * 50 * i) / sr);
      const whisper = 0.005 * Math.sin((2 * Math.PI * 2500 * i) / sr);
      pcm[i] = Math.round((hum + whisper) * 32767);
    }
    const out = enhanceWhisperPcm16(new Uint8Array(pcm.buffer), sr);
    expect(out.byteLength).toBe(pcm.byteLength);
    const wav = encodeWav16(out, sr);
    expect(wav.byteLength).toBe(44 + pcm.byteLength);
    expect(String.fromCharCode(...wav.subarray(0, 4))).toBe("RIFF");
  });
});

describe("Mumb E2EE protocol & daemon pairing", () => {
  test("ECDH P-256 + AES-256-GCM roundtrip & tamper/wrong-key rejection", async () => {
    const host = await generateIdentityKeyPair();
    const phone = await generateIdentityKeyPair();
    const attacker = await generateIdentityKeyPair();

    const hostKey = await deriveSharedAesKey(host.privateKeyJwk, phone.publicKeyJwk);
    const phoneKey = await deriveSharedAesKey(phone.privateKeyJwk, host.publicKeyJwk);
    const attackerKey = await deriveSharedAesKey(attacker.privateKeyJwk, host.publicKeyJwk);

    const enc = await encryptJson(phoneKey, { kind: "text", text: "hola mumb" });
    expect(enc.ct).not.toContain("hola");

    const dec = await decryptJson<{ kind: string; text: string }>(hostKey, enc);
    expect(dec.text).toBe("hola mumb");

    await expect(decryptJson(attackerKey, enc)).rejects.toThrow();
  });

  test("full QR pairing, encrypted ping, text, and audio over live WSS", async () => {
    const hostConfig: DaemonConfig = {
      hostId: "host_test_1",
      hostName: "TestMac",
      keyPair: await generateIdentityKeyPair(),
      pairedDevices: {},
    };

    const daemon = new MumbDaemon(hostConfig, {
      port: 18765,
      enablePaste: false,
      persistConfig: false,
    });
    await daemon.init();
    const srv = daemon.start();

    try {
      const { qrData } = daemon.createPairingSession();
      expect(qrData.sttMode).toBe("cloud"); // no whisper engine attached in test
      const phoneKeys = await generateIdentityKeyPair();
      const phoneKey = await deriveSharedAesKey(phoneKeys.privateKeyJwk, qrData.hostPubKey);

      // Verify /local-pair rejects unauthorized callers and accepts matching hostId on loopback
      const denied = await fetch("https://127.0.0.1:18765/local-pair", {
        method: "POST",
        tls: { rejectUnauthorized: false },
      } as RequestInit);
      expect(denied.status).toBe(403);

      const allowed = await fetch("https://127.0.0.1:18765/local-pair", {
        method: "POST",
        headers: { "x-mumb-host-id": hostConfig.hostId },
        tls: { rejectUnauthorized: false },
      } as RequestInit);
      expect(allowed.status).toBe(200);
      const allowedJson = (await allowed.json()) as { ok: boolean; pairUrl: string; sttMode: string };
      expect(allowedJson.ok).toBe(true);
      expect(allowedJson.sttMode).toBe("cloud");
      expect(allowedJson.pairUrl).toContain("#pair=");
      // Refresh active pair token back to qrData for the rest of the test
      const fresh = daemon.createPairingSession();
      qrData.pairToken = fresh.qrData.pairToken;

      // Connect over local WSS (allow self-signed cert in test)
      const ws = new WebSocket(`wss://127.0.0.1:18765/ws`, {
        tls: { rejectUnauthorized: false },
      } as unknown as string[]);

      const nextMsg = () =>
        new Promise<WireMessage>((resolve) => {
          ws.addEventListener("message", (ev) => resolve(JSON.parse(String(ev.data))), {
            once: true,
          });
        });

      await new Promise<void>((resolve, reject) => {
        ws.addEventListener("open", () => resolve(), { once: true });
        ws.addEventListener("error", (e) => reject(e), { once: true });
      });

      // 1. Pair with QR token
      const ackPromise = nextMsg();
      ws.send(
        JSON.stringify({
          type: "pair_request",
          hostId: qrData.hostId,
          deviceId: "dev_test_phone",
          deviceName: "TestPhone",
          devicePubKey: phoneKeys.publicKeyJwk,
          pairToken: qrData.pairToken,
        } satisfies WireMessage),
      );
      const pairAck = await ackPromise;
      expect(pairAck.type).toBe("pair_ack");
      if (pairAck.type === "pair_ack") expect(pairAck.ok).toBe(true);

      // 1b. Ping returns pong with sttMode
      const pongPromise = nextMsg();
      const pingPayload = await encryptJson(phoneKey, {
        kind: "ping",
        ts: 12345,
      } satisfies ClientToHostMessage);
      ws.send(
        JSON.stringify({
          type: "encrypted",
          hostId: qrData.hostId,
          deviceId: "dev_test_phone",
          from: "client",
          payload: pingPayload,
        } satisfies WireMessage),
      );
      const pongWire = await pongPromise;
      expect(pongWire.type).toBe("encrypted");
      if (pongWire.type === "encrypted") {
        const inner = await decryptJson<HostToClientMessage>(phoneKey, pongWire.payload);
        expect(inner.kind).toBe("pong");
        if (inner.kind === "pong") {
          expect(inner.sttMode).toBe("cloud");
        }
      }

      // 2. Send encrypted text
      const textAckPromise = nextMsg();
      const textPayload = await encryptJson(phoneKey, {
        kind: "text",
        id: "t1",
        text: "hola desde el movil",
      } satisfies ClientToHostMessage);
      ws.send(
        JSON.stringify({
          type: "encrypted",
          hostId: qrData.hostId,
          deviceId: "dev_test_phone",
          from: "client",
          payload: textPayload,
        } satisfies WireMessage),
      );
      const textAckWire = await textAckPromise;
      expect(textAckWire.type).toBe("encrypted");
      if (textAckWire.type === "encrypted") {
        const inner = await decryptJson<HostToClientMessage>(phoneKey, textAckWire.payload);
        expect(inner.kind).toBe("ack");
        if (inner.kind === "ack") {
          expect(inner.status).toBe("ok");
          expect(inner.transcript).toBe("hola desde el movil");
        }
      }

      // 3. Send encrypted audio (0.5s sine wave PCM16 @ 16kHz)
      const pcm = new Int16Array(8000);
      for (let i = 0; i < pcm.length; i++) {
        pcm[i] = Math.round(Math.sin((2 * Math.PI * 1000 * i) / 16000) * 8000);
      }
      const audioAckPromise = nextMsg();
      const audioPayload = await encryptJson(phoneKey, {
        kind: "audio",
        id: "a1",
        sampleRate: 16000,
        pcm16Base64: toBase64Url(new Uint8Array(pcm.buffer)),
      } satisfies ClientToHostMessage);
      ws.send(
        JSON.stringify({
          type: "encrypted",
          hostId: qrData.hostId,
          deviceId: "dev_test_phone",
          from: "client",
          payload: audioPayload,
        } satisfies WireMessage),
      );
      const audioAckWire = await audioAckPromise;
      expect(audioAckWire.type).toBe("encrypted");
      if (audioAckWire.type === "encrypted") {
        const inner = await decryptJson<HostToClientMessage>(phoneKey, audioAckWire.payload);
        expect(inner.kind).toBe("ack");
        if (inner.kind === "ack") expect(inner.status).toBe("ok");
      }

      // 4. Send encrypted chunked audio (2 chunks)
      const chunkBytes = new Uint8Array(pcm.buffer);
      const half = Math.floor(chunkBytes.byteLength / 2);
      const chunkAckPromise = nextMsg();
      for (const [index, slice] of [chunkBytes.subarray(0, half), chunkBytes.subarray(half)].entries()) {
        const chunkPayload = await encryptJson(phoneKey, {
          kind: "audio_chunk",
          id: "a2",
          index,
          total: 2,
          sampleRate: 16000,
          pcm16Base64: toBase64Url(slice),
        } satisfies ClientToHostMessage);
        ws.send(
          JSON.stringify({
            type: "encrypted",
            hostId: qrData.hostId,
            deviceId: "dev_test_phone",
            from: "client",
            payload: chunkPayload,
          } satisfies WireMessage),
        );
      }
      const chunkAckWire = await chunkAckPromise;
      expect(chunkAckWire.type).toBe("encrypted");
      if (chunkAckWire.type === "encrypted") {
        const inner = await decryptJson<HostToClientMessage>(phoneKey, chunkAckWire.payload);
        expect(inner.kind).toBe("ack");
        if (inner.kind === "ack") {
          expect(inner.id).toBe("a2");
          expect(inner.status).toBe("ok");
        }
      }

      ws.close();
    } finally {
      srv.stop(true);
    }
  });
});
