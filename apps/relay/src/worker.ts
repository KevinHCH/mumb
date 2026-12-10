import { DurableObject } from "cloudflare:workers";
import type { WireMessage } from "@mumb/protocol";

export interface RelayEnv {
  AI?: Ai;
  TRANSCRIBE_LIMITER?: RateLimit;
  GROQ_API_KEY?: string;
  MUMB_PRO_TOKEN?: string;
}

const MAX_AUDIO_BYTES = 4 * 1024 * 1024; // 4 MB (~2 min of 16 kHz mono WAV)

function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return true;
  if (origin === "https://mumb.sh" || origin === "https://www.mumb.sh") return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  if (/^https:\/\/[a-z0-9-]+\.mumb\.sh$/.test(origin)) return true;
  return false;
}

function corsHeadersFor(request: Request): Record<string, string> {
  const origin = request.headers.get("origin");
  const allowOrigin = origin && isAllowedOrigin(origin) ? origin : "https://mumb.sh";
  return {
    "access-control-allow-origin": allowOrigin,
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type, authorization",
    vary: "Origin",
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(bytes.length, i + chunkSize));
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

interface WorkerExports {
  RelayRoom: DurableObjectNamespace<RelayRoom>;
}

type WorkerCtx = ExecutionContext & { exports: WorkerExports };

const CORS_HEADERS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization",
};

/**
 * Durable Object using Cloudflare WebSocket Hibernation API.
 * One isolated RelayRoom per `hostId`, so it scales horizontally to millions of pairs
 * while paying ~0 compute during idle periods.
 *
 * Strictly zero-knowledge for E2EE mode: only inspects `type`, `hostId`, and `deviceId`,
 * never decrypts or logs `payload`.
 */
export class RelayRoom extends DurableObject<RelayEnv> {
  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
      return new Response("Expected WebSocket upgrade", { status: 426 });
    }

    const url = new URL(request.url);
    const role = url.searchParams.get("role") === "host" ? "host" : "client";
    const deviceId = url.searchParams.get("deviceId") ?? "unknown";

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];

    // Tag socket for zero-RAM hibernation routing
    const tags = role === "host" ? ["host"] : ["client", `dev:${deviceId}`];
    this.ctx.acceptWebSocket(server, tags);

    if (role === "host") {
      // Replace any stale host sockets and notify waiting mobile clients
      for (const ws of this.ctx.getWebSockets("host")) {
        if (ws !== server) {
          try {
            ws.close(1000, "Replaced by new host connection");
          } catch {
            // ignore
          }
        }
      }
      this.broadcastToClients({
        type: "peer_status",
        hostId: url.searchParams.get("hostId") ?? "",
        hostOnline: true,
      });
    } else {
      const hostOnline = this.ctx.getWebSockets("host").length > 0;
      server.send(
        JSON.stringify({
          type: "peer_status",
          hostId: url.searchParams.get("hostId") ?? "",
          hostOnline,
        } satisfies WireMessage),
      );
    }

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const text = typeof raw === "string" ? raw : new TextDecoder().decode(raw);
    let msg: WireMessage;
    try {
      msg = JSON.parse(text);
    } catch {
      return;
    }

    if (msg.type === "host_hello") {
      this.broadcastToClients({
        type: "peer_status",
        hostId: msg.hostId,
        hostOnline: true,
      });
      return;
    }

    if (msg.type === "client_hello") {
      const hostOnline = this.ctx.getWebSockets("host").length > 0;
      ws.send(
        JSON.stringify({
          type: "peer_status",
          hostId: msg.hostId,
          hostOnline,
        } satisfies WireMessage),
      );
      return;
    }

    // Client -> Host blind E2EE forwarding
    if (msg.type === "pair_request" || (msg.type === "encrypted" && msg.from === "client")) {
      const hostSockets = this.ctx.getWebSockets("host");
      if (hostSockets.length > 0) {
        for (const hostWs of hostSockets) {
          hostWs.send(text);
        }
      } else if (msg.type === "pair_request") {
        ws.send(
          JSON.stringify({
            type: "pair_ack",
            hostId: msg.hostId,
            deviceId: msg.deviceId,
            ok: false,
            error: "Host offline",
          } satisfies WireMessage),
        );
      }
      return;
    }

    // Host -> Client blind E2EE forwarding
    if (msg.type === "pair_ack" || (msg.type === "encrypted" && msg.from === "host")) {
      const targets = this.ctx.getWebSockets(`dev:${msg.deviceId}`);
      if (targets.length > 0) {
        for (const target of targets) target.send(text);
      } else {
        // Fallback: send to all client sockets in this room (paired device will decrypt; others ignore)
        for (const clientWs of this.ctx.getWebSockets("client")) {
          clientWs.send(text);
        }
      }
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const tags = this.ctx.getTags(ws);
    if (tags.includes("host")) {
      const remainingHosts = this.ctx.getWebSockets("host").filter((s) => s !== ws);
      if (remainingHosts.length === 0) {
        this.broadcastToClients({
          type: "peer_status",
          hostId: "",
          hostOnline: false,
        });
      }
    }
  }

  private broadcastToClients(msg: WireMessage): void {
    const serialized = JSON.stringify(msg);
    for (const clientWs of this.ctx.getWebSockets("client")) {
      try {
        clientWs.send(serialized);
      } catch {
        // ignore closed sockets
      }
    }
  }
}

/**
 * Web preview & managed cloud STT endpoint backed by Cloudflare Workers AI
 * (@cf/openai/whisper-large-v3-turbo), with per-IP rate limiting.
 */
async function handleCloudTranscribe(request: Request, env: RelayEnv): Promise<Response> {
  const cors = corsHeadersFor(request);
  const origin = request.headers.get("origin");
  if (origin && !isAllowedOrigin(origin)) {
    return Response.json({ error: "Origin not allowed" }, { status: 403, headers: cors });
  }

  if (env.MUMB_PRO_TOKEN) {
    const auth = request.headers.get("authorization") ?? "";
    if (auth !== `Bearer ${env.MUMB_PRO_TOKEN}`) {
      return Response.json({ error: "Unauthorized" }, { status: 401, headers: cors });
    }
  }

  // Per-IP rate limit to protect Workers AI quota.
  if (env.TRANSCRIBE_LIMITER) {
    const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
    const { success } = await env.TRANSCRIBE_LIMITER.limit({ key: `tr:${ip}` });
    if (!success) {
      return Response.json(
        { error: "Rate limit exceeded. Wait a moment or pair your computer for unlimited local Whisper." },
        { status: 429, headers: cors },
      );
    }
  }

  const incoming = await request.formData();
  const file = incoming.get("file");
  if (!file || !(file instanceof File)) {
    return Response.json({ error: "Missing audio file" }, { status: 400, headers: cors });
  }
  if (file.size === 0) {
    return Response.json({ error: "Empty audio file" }, { status: 400, headers: cors });
  }
  if (file.size > MAX_AUDIO_BYTES) {
    return Response.json({ error: "Audio clip too long (max 4 MB)." }, { status: 413, headers: cors });
  }

  const language = String(incoming.get("language") ?? "auto");
  const t0 = Date.now();

  if (env.AI) {
    const rawBuf = await file.arrayBuffer();
    try {
      // Primary: Deepgram Nova-3 on Cloudflare Workers AI (binary stream, sub-second, smart_format).
      const novaInput: {
        audio: { body: ReadableStream; contentType: string };
        smart_format: boolean;
        punctuate: boolean;
        language?: string;
      } = {
        audio: {
          body: new Response(rawBuf).body!,
          contentType: file.type || "audio/wav",
        },
        smart_format: true,
        punctuate: true,
      };
      if (language === "es" || language === "en") {
        novaInput.language = language;
      } else {
        novaInput.language = "multi";
      }

      const novaRes = await env.AI.run("@cf/deepgram/nova-3", novaInput);
      const transcript =
        novaRes.results?.channels?.[0]?.alternatives?.[0]?.transcript?.trim() ?? "";

      return Response.json(
        {
          text: transcript,
          language: language === "auto" ? "multi" : language,
          latencyMs: Date.now() - t0,
          provider: "cf-deepgram-nova-3",
        },
        { headers: cors },
      );
    } catch (novaErr) {
      // Fallback to Whisper Large V3 Turbo if Nova-3 rejects or fails.
      try {
        const base64Audio = bytesToBase64(new Uint8Array(rawBuf));
        const input: {
          audio: string;
          task: string;
          vad_filter: boolean;
          condition_on_previous_text: boolean;
          language?: string;
        } = {
          audio: base64Audio,
          task: "transcribe",
          vad_filter: false,
          condition_on_previous_text: false,
        };
        if (language === "es" || language === "en") {
          input.language = language;
        }

        const result = await env.AI.run("@cf/openai/whisper-large-v3-turbo", input);
        return Response.json(
          {
            text: (result.text ?? "").trim(),
            language: result.transcription_info?.language,
            latencyMs: Date.now() - t0,
            provider: "cf-whisper-large-v3-turbo",
          },
          { headers: cors },
        );
      } catch (err) {
        return Response.json(
          {
            error: `Workers AI transcription error: ${(err as Error).message} (nova-3: ${(novaErr as Error).message})`,
          },
          { status: 502, headers: cors },
        );
      }
    }
  }

  if (!env.GROQ_API_KEY) {
    return Response.json(
      { error: "Cloud transcription is not configured on this relay." },
      { status: 503, headers: cors },
    );
  }

  const groqForm = new FormData();
  groqForm.append("file", file, "whisper.wav");
  groqForm.append("model", "whisper-large-v3-turbo");
  groqForm.append("response_format", "json");
  groqForm.append("temperature", "0");
  if (language === "es" || language === "en") {
    groqForm.append("language", language);
  }

  const groqRes = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { authorization: `Bearer ${env.GROQ_API_KEY}` },
    body: groqForm,
  });

  if (!groqRes.ok) {
    const detail = await groqRes.text();
    return Response.json(
      { error: `Groq upstream error (${groqRes.status})`, detail },
      { status: 502, headers: cors },
    );
  }

  const data = (await groqRes.json()) as { text?: string };
  return Response.json(
    {
      text: (data.text ?? "").trim(),
      latencyMs: Date.now() - t0,
      provider: "groq-whisper-large-v3-turbo",
    },
    { headers: cors },
  );
}

export default {
  async fetch(request: Request, env: RelayEnv, ctx: WorkerCtx): Promise<Response> {
    const url = new URL(request.url);
    const cors = corsHeadersFor(request);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    if (url.pathname === "/health") {
      return Response.json(
        {
          ok: true,
          service: "mumb-relay",
          cloudTranscribeEnabled: Boolean(env.AI || env.GROQ_API_KEY),
          provider: env.AI ? "cf-deepgram-nova-3" : env.GROQ_API_KEY ? "groq" : null,
        },
        { headers: cors },
      );
    }

    if (url.pathname === "/api/transcribe" && request.method === "POST") {
      return handleCloudTranscribe(request, env);
    }

    if (url.pathname === "/ws") {
      const hostId = url.searchParams.get("hostId");
      if (!hostId || hostId.length > 64) {
        return new Response("Missing or invalid hostId query param", { status: 400 });
      }
      const stub = ctx.exports.RelayRoom.getByName(hostId);
      return stub.fetch(request);
    }

    return new Response("Mumb E2EE Blind Relay (Cloudflare Workers + Durable Objects)\n", {
      status: 200,
      headers: CORS_HEADERS,
    });
  },
};
