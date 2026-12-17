import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { ServerWebSocket } from "bun";

declare const __MUMB_EMBEDDED_HTML__: string | undefined;
declare const __MUMB_EMBEDDED_CLIENT_JS__: string | undefined;
import {
  decryptJson,
  deriveSharedAesKey,
  encryptJson,
  fromBase64Url,
  randomToken,
  type ClientToHostMessage,
  type HostSttMode,
  type HostToClientMessage,
  type QrPairingData,
  type WireMessage,
} from "@mumb/protocol";
import { saveAndAnalyzePcm16 } from "./audio_stats";
import type { CleanupEngine } from "./cleanup";
import { encodeWav16, enhanceWhisperPcm16 } from "./dsp";
import { appendHistory } from "./history";
import { pasteAtCursor } from "./paste";
import { ensureTlsCert, getLanIp, saveConfig, MUMB_DIR, type DaemonConfig } from "./state";
import type { WhisperEngine } from "./whisper";

interface ActivePairSession {
  token: string;
  expiresAt: number;
}

export interface DaemonOptions {
  port: number;
  relayUrl?: string;
  appUrl?: string; // e.g. https://mumb.sh/app (uses real Cloudflare HTTPS instead of self-signed LAN URL)
  enablePaste: boolean;
  sttMode?: HostSttMode;
  persistConfig?: boolean;
  whisper?: WhisperEngine;
  cleanup?: CleanupEngine;
}

interface PendingAudioAssembly {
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

export class MumbDaemon {
  private config: DaemonConfig;
  private opts: DaemonOptions;
  private lanIp: string;
  private sharedKeys = new Map<string, CryptoKey>();
  private pendingAudio = new Map<string, PendingAudioAssembly>();
  private activePair: ActivePairSession | null = null;
  private relayWs: WebSocket | null = null;
  private clientBundleJs = "";
  private mobileHtml = "";

  constructor(config: DaemonConfig, opts: DaemonOptions) {
    this.config = config;
    this.opts = opts;
    this.lanIp = getLanIp();
  }

  get lanBaseUrl(): string {
    return `https://${this.lanIp}:${this.opts.port}`;
  }

  get sttMode(): HostSttMode {
    if (this.opts.sttMode) return this.opts.sttMode;
    return this.opts.whisper?.isReady ? "local" : "cloud";
  }

  async init(): Promise<void> {
    // Pre-derive shared AES keys for already-paired phones
    for (const dev of Object.values(this.config.pairedDevices)) {
      const key = await deriveSharedAesKey(this.config.keyPair.privateKeyJwk, dev.publicKeyJwk);
      this.sharedKeys.set(dev.deviceId, key);
    }

    // Use build-time embedded mobile assets when running as a standalone installed bundle;
    // otherwise bundle directly from the monorepo for live development and tests.
    const embeddedHtml = typeof __MUMB_EMBEDDED_HTML__ === "string" ? __MUMB_EMBEDDED_HTML__ : "";
    const embeddedClientJs =
      typeof __MUMB_EMBEDDED_CLIENT_JS__ === "string" ? __MUMB_EMBEDDED_CLIENT_JS__ : "";

    if (embeddedHtml && embeddedClientJs) {
      this.mobileHtml = embeddedHtml;
      this.clientBundleJs = embeddedClientJs;
    } else {
      const mobileRoot = resolve(import.meta.dir, "../../mobile");
      this.mobileHtml = readFileSync(resolve(mobileRoot, "index.html"), "utf8");
      const built = await Bun.build({
        entrypoints: [resolve(mobileRoot, "src/client.ts")],
        root: mobileRoot,
        target: "browser",
        minify: false,
      });
      if (!built.success) {
        throw new Error(
          `Failed to bundle mobile client: ${built.logs.map((l) => l.message).join("\n")}`,
        );
      }
      this.clientBundleJs = await built.outputs[0]!.text();
    }
  }

  createPairingSession(ttlMs = 15 * 60 * 1000): { qrData: QrPairingData; pairUrl: string } {
    const token = randomToken(16);
    this.activePair = { token, expiresAt: Date.now() + ttlMs };
    const pub = this.config.keyPair.publicKeyJwk;
    const qrData: QrPairingData = {
      v: 1,
      hostId: this.config.hostId,
      hostName: this.config.hostName,
      hostPubKey: { kty: pub.kty, crv: pub.crv, x: pub.x, y: pub.y },
      pairToken: token,
      lanUrl: `wss://${this.lanIp}:${this.opts.port}/ws`,
      relayUrl: this.opts.relayUrl,
      hostKind: "daemon",
      sttMode: this.sttMode,
    };
    const encoded = Buffer.from(JSON.stringify(qrData)).toString("base64url");
    const base = (this.opts.appUrl || this.lanBaseUrl).replace(/\/$/, "");
    const sep = this.opts.appUrl ? "" : "/";
    return {
      qrData,
      pairUrl: `${base}${sep}#pair=${encoded}`,
    };
  }

  start(): ReturnType<typeof Bun.serve> {
    const tls = ensureTlsCert(this.lanIp);
    const self = this;

    const server = Bun.serve<{ deviceId?: string }>({
      hostname: "0.0.0.0",
      port: this.opts.port,
      tls,
      fetch(req, srv) {
        const url = new URL(req.url);
        if (url.pathname === "/ws") {
          if (srv.upgrade(req, { data: {} })) return;
          return new Response("Upgrade failed", { status: 400 });
        }
        if (url.pathname === "/client.js") {
          return new Response(self.clientBundleJs, {
            headers: { "content-type": "application/javascript; charset=utf-8" },
          });
        }
        if (url.pathname.startsWith("/fonts/")) {
          // The phone page shares the web app's self-hosted fonts when running from the repo.
          const name = url.pathname.slice("/fonts/".length);
          if (!/^[a-z0-9-]+\.woff2$/.test(name)) return new Response("Not found", { status: 404 });
          const fontPath = resolve(import.meta.dir, "../../web/public/fonts", name);
          if (!existsSync(fontPath)) return new Response("Not found", { status: 404 });
          return new Response(Bun.file(fontPath), {
            headers: { "content-type": "font/woff2", "cache-control": "public, max-age=604800" },
          });
        }
        const brandAssets: Record<string, string> = {
          "/logo.png": "image/png",
          "/apple-touch-icon.png": "image/png",
          "/favicon.svg": "image/svg+xml; charset=utf-8",
          "/favicon-light.svg": "image/svg+xml; charset=utf-8",
          "/favicon-dark.svg": "image/svg+xml; charset=utf-8",
        };
        if (url.pathname in brandAssets) {
          const assetPath = resolve(import.meta.dir, "../../web/public", url.pathname.slice(1));
          if (!existsSync(assetPath)) return new Response("Not found", { status: 404 });
          return new Response(Bun.file(assetPath), {
            headers: {
              "content-type": brandAssets[url.pathname],
              "cache-control": "public, max-age=604800",
            },
          });
        }
        if (url.pathname === "/local-pair" && req.method === "POST") {
          const ip = srv.requestIP(req)?.address ?? "";
          const isLoopback = ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1";
          const authHostId = req.headers.get("x-mumb-host-id");
          if (!isLoopback || authHostId !== self.config.hostId) {
            return new Response("Forbidden", { status: 403 });
          }
          const { pairUrl } = self.createPairingSession();
          return Response.json({ ok: true, pairUrl, sttMode: self.sttMode });
        }
        if (url.pathname === "/health") {
          return Response.json({
            ok: true,
            hostId: self.config.hostId,
            hostName: self.config.hostName,
            sttMode: self.sttMode,
            pairedCount: Object.keys(self.config.pairedDevices).length,
          });
        }
        return new Response(self.mobileHtml, {
          headers: { "content-type": "text/html; charset=utf-8" },
        });
      },
      websocket: {
        maxPayloadLength: 10 * 1024 * 1024,
        async message(ws, raw) {
          const text = typeof raw === "string" ? raw : new TextDecoder().decode(raw);
          await self.handleWireMessage(text, (reply) => ws.send(JSON.stringify(reply)), "LAN");
        },
      },
    });

    if (this.opts.relayUrl) {
      this.connectRelay(this.opts.relayUrl);
    }

    return server;
  }

  private connectRelay(relayUrl: string): void {
    const connect = () => {
      try {
        const wsUrl = new URL(relayUrl);
        wsUrl.searchParams.set("hostId", this.config.hostId);
        wsUrl.searchParams.set("role", "host");
        const ws = new WebSocket(wsUrl.toString());
        this.relayWs = ws;
        ws.addEventListener("open", () => {
          console.log(`🟣 Connected outbound to E2EE Relay: ${relayUrl}`);
          ws.send(
            JSON.stringify({
              type: "host_hello",
              hostId: this.config.hostId,
            } satisfies WireMessage),
          );
        });
        ws.addEventListener("message", async (ev) => {
          const text = typeof ev.data === "string" ? ev.data : "";
          await this.handleWireMessage(text, (reply) => ws.send(JSON.stringify(reply)), "RELAY");
        });
        ws.addEventListener("close", () => {
          setTimeout(connect, 3000);
        });
        ws.addEventListener("error", () => {
          // reconnect handled by close
        });
      } catch {
        setTimeout(connect, 3000);
      }
    };
    connect();
  }

  private async handleWireMessage(
    raw: string,
    send: (msg: WireMessage) => void,
    via: "LAN" | "RELAY",
  ): Promise<void> {
    let msg: WireMessage;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    if (msg.type === "client_hello") {
      send({ type: "peer_status", hostId: this.config.hostId, hostOnline: true });
      return;
    }

    if (msg.type === "pair_request") {
      if (msg.hostId !== this.config.hostId) {
        send({
          type: "pair_ack",
          hostId: this.config.hostId,
          deviceId: msg.deviceId,
          ok: false,
          error: "Wrong hostId",
        });
        return;
      }

      const valid =
        this.activePair &&
        this.activePair.token === msg.pairToken &&
        Date.now() < this.activePair.expiresAt;

      if (!valid) {
        console.log(`❌ Rejected pairing from ${msg.deviceName} (invalid/expired token)`);
        send({
          type: "pair_ack",
          hostId: this.config.hostId,
          deviceId: msg.deviceId,
          ok: false,
          error: "Pairing token invalid or expired. Press [p] on Mac to generate a fresh QR.",
        });
        return;
      }

      const sharedKey = await deriveSharedAesKey(
        this.config.keyPair.privateKeyJwk,
        msg.devicePubKey,
      );
      this.sharedKeys.set(msg.deviceId, sharedKey);
      this.config.pairedDevices[msg.deviceId] = {
        deviceId: msg.deviceId,
        deviceName: msg.deviceName,
        publicKeyJwk: msg.devicePubKey,
        pairedAt: new Date().toISOString(),
      };
      if (this.opts.persistConfig !== false) {
        saveConfig(this.config);
      }
      this.activePair = null; // One-time token consumed

      console.log(`✅ Paired new device [${via}]: ${msg.deviceName} (${msg.deviceId})`);
      send({
        type: "pair_ack",
        hostId: this.config.hostId,
        deviceId: msg.deviceId,
        ok: true,
      });
      return;
    }

    if (msg.type === "encrypted" && msg.from === "client") {
      const sharedKey = this.sharedKeys.get(msg.deviceId);
      if (!sharedKey) {
        console.log(`⚠️  Ignored encrypted message from unknown device: ${msg.deviceId}`);
        return;
      }

      let inner: ClientToHostMessage;
      try {
        inner = await decryptJson<ClientToHostMessage>(sharedKey, msg.payload);
      } catch {
        console.log(`⚠️  Failed to decrypt payload from ${msg.deviceId}`);
        return;
      }

      const sendEncrypted = async (reply: HostToClientMessage) => {
        const payload = await encryptJson(sharedKey, reply);
        send({
          type: "encrypted",
          hostId: this.config.hostId,
          deviceId: msg.deviceId,
          from: "host",
          payload,
        });
      };

      if (inner.kind === "ping") {
        await sendEncrypted({
          kind: "pong",
          ts: inner.ts,
          hostName: this.config.hostName,
          sttMode: this.sttMode,
        });
        return;
      }

      if (inner.kind === "text") {
        const t0 = performance.now();
        console.log(
          `💬 [${via}] Encrypted text received${inner.autoEnter ? " (+Enter)" : ""}: ${JSON.stringify(inner.text)}`,
        );

        let detail = "Received (paste disabled)";
        let status: "ok" | "error" = "ok";
        if (this.opts.enablePaste) {
          const res = await pasteAtCursor(inner.text, { autoEnter: inner.autoEnter });
          if (res.ok) {
            detail = inner.autoEnter ? "Pasted & sent (Enter)" : "Pasted at cursor";
          } else {
            status = "error";
            detail = res.error ?? "Paste failed";
            console.log(`⚠️  Paste error: ${detail}`);
          }
        }

        await sendEncrypted({
          kind: "ack",
          id: inner.id,
          status,
          transcript: inner.text,
          latencyMs: Math.round(performance.now() - t0),
          detail,
        });
        return;
      }

      if (inner.kind === "audio" || inner.kind === "audio_chunk") {
        let pcmBytes: Uint8Array;
        let audioId = inner.id;
        let sampleRate = inner.sampleRate;
        let language = inner.language;
        let autoEnter = inner.autoEnter;
        let cleanupOpt = inner.cleanup;
        let pasteOpt = inner.paste;

        if (inner.kind === "audio_chunk") {
          const now = Date.now();
          for (const [k, v] of this.pendingAudio) {
            if (now - v.createdAt > 60_000) this.pendingAudio.delete(k);
          }
          if (inner.total < 1 || inner.total > 64 || inner.index < 0 || inner.index >= inner.total) {
            return;
          }
          const key = `${msg.deviceId}:${inner.id}`;
          let entry = this.pendingAudio.get(key);
          if (!entry || entry.total !== inner.total) {
            entry = {
              total: inner.total,
              received: 0,
              chunks: new Array(inner.total),
              sampleRate: inner.sampleRate,
              language: inner.language,
              autoEnter: inner.autoEnter,
              cleanup: inner.cleanup,
              paste: inner.paste,
              createdAt: now,
            };
            this.pendingAudio.set(key, entry);
          }
          if (!entry.chunks[inner.index]) {
            entry.chunks[inner.index] = fromBase64Url(inner.pcm16Base64);
            entry.received++;
          }
          if (entry.received < entry.total) {
            return;
          }
          this.pendingAudio.delete(key);
          const totalBytes = entry.chunks.reduce((acc, c) => acc + (c?.byteLength ?? 0), 0);
          pcmBytes = new Uint8Array(totalBytes);
          let offset = 0;
          for (const c of entry.chunks) {
            if (!c) return;
            pcmBytes.set(c, offset);
            offset += c.byteLength;
          }
          sampleRate = entry.sampleRate;
          language = entry.language;
          autoEnter = entry.autoEnter;
          cleanupOpt = entry.cleanup;
          pasteOpt = entry.paste;
        } else {
          pcmBytes = fromBase64Url(inner.pcm16Base64);
        }

        const t0 = performance.now();
        const persist = this.opts.persistConfig !== false;
        const stats = saveAndAnalyzePcm16(pcmBytes, sampleRate, persist);

        // Apply pure-TS Whisper DSP chain
        const enhancedPcm = enhanceWhisperPcm16(pcmBytes, sampleRate);
        const dspWav = encodeWav16(enhancedPcm, sampleRate);
        if (persist) {
          writeFileSync(join(MUMB_DIR, "last_phone_dsp.wav"), dspWav);
        }

        const lang = language ?? "auto";
        console.log(
          `🎙️  [${via}] Audio E2EE (${stats.durationSec.toFixed(1)}s @ ${sampleRate} Hz | ` +
            `SNR ${stats.snrDb.toFixed(1)} dB | lang=${lang})`,
        );

        const whisper = this.opts.whisper;
        if (whisper?.isReady) {
          try {
            const tr = await whisper.transcribeWav(dspWav, lang);
            let finalText = tr.text;
            let cleanupMs = 0;
            let usedCleanup = false;
            let cleanupGuarded = false;

            const wantsCleanup = cleanupOpt !== false;
            const cleanup = this.opts.cleanup;
            if (finalText && wantsCleanup && cleanup?.isReady) {
              try {
                const cl = await cleanup.clean(finalText);
                cleanupMs = cl.latencyMs;
                usedCleanup = true;
                cleanupGuarded = cl.guarded;
                finalText = cl.text;
              } catch (clErr) {
                console.log(`⚠️  Cleanup LLM error (usando Whisper directo): ${(clErr as Error).message}`);
              }
            }

            const totalMs = Math.round(performance.now() - t0);

            if (persist) {
              appendHistory({
                ts: new Date().toISOString(),
                via,
                language: lang,
                durationSec: Number(stats.durationSec.toFixed(2)),
                snrDb: Number(stats.snrDb.toFixed(1)),
                rawTranscript: tr.rawText,
                sanitizedTranscript: tr.text,
                finalTranscript: finalText,
                usedCleanup,
                cleanupGuarded,
                whisperMs: tr.latencyMs,
                cleanupMs,
                autoEnter: Boolean(autoEnter),
              });
            }

            if (!finalText) {
              console.log(`   ↳ (sin texto útil tras filtro, raw=${JSON.stringify(tr.rawText)}, ${tr.latencyMs} ms)`);
              await sendEncrypted({
                kind: "ack",
                id: audioId,
                status: "ok",
                transcript: "",
                rawTranscript: tr.rawText,
                snrDb: Number(stats.snrDb.toFixed(1)),
                latencyMs: totalMs,
                detail: `Sin voz útil (SNR ${stats.snrDb.toFixed(1)} dB)`,
              });
              return;
            }

            const timingLabel = usedCleanup
              ? `${tr.latencyMs}ms + IA ${cleanupMs}ms`
              : `${tr.latencyMs}ms`;
            if (tr.rawText !== finalText) {
              console.log(`   raw: ${JSON.stringify(tr.rawText)}`);
            }
            console.log(
              `✍️  [${timingLabel}]${autoEnter ? " (+Enter)" : ""}: ${JSON.stringify(finalText)}`,
            );

            let detail = `Transcrito (${timingLabel})`;
            let status: "ok" | "error" = "ok";
            const shouldPaste = this.opts.enablePaste && pasteOpt !== false;
            if (shouldPaste) {
              const res = await pasteAtCursor(finalText, { autoEnter });
              if (res.ok) {
                detail = autoEnter
                  ? `Pegado + Enter (${timingLabel})`
                  : `Pegado (${timingLabel})`;
              } else {
                status = "error";
                detail = res.error ?? "Paste failed";
                console.log(`⚠️  Paste error: ${detail}`);
              }
            }

            await sendEncrypted({
              kind: "ack",
              id: audioId,
              status,
              transcript: finalText,
              rawTranscript: tr.rawText !== finalText ? tr.rawText : undefined,
              snrDb: Number(stats.snrDb.toFixed(1)),
              floorDb: Number(stats.floorDb.toFixed(1)),
              speechDb: Number(stats.speechDb.toFixed(1)),
              latencyMs: totalMs,
              detail,
            });
            return;
          } catch (err) {
            const msgErr = (err as Error).message;
            console.log(`❌ Whisper error: ${msgErr}`);
            await sendEncrypted({
              kind: "ack",
              id: audioId,
              status: "error",
              latencyMs: Math.round(performance.now() - t0),
              detail: `Error Whisper: ${msgErr}`,
            });
            return;
          }
        }

        await sendEncrypted({
          kind: "ack",
          id: audioId,
          status: "ok",
          snrDb: Number(stats.snrDb.toFixed(1)),
          floorDb: Number(stats.floorDb.toFixed(1)),
          speechDb: Number(stats.speechDb.toFixed(1)),
          latencyMs: Math.round(performance.now() - t0),
          detail: `Audio E2EE OK (${stats.durationSec.toFixed(1)}s, SNR ${stats.snrDb.toFixed(1)} dB)`,
        });
      }
    }
  }
}
