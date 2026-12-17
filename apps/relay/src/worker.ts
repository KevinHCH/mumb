import { DurableObject } from "cloudflare:workers";
import type { WireMessage } from "@mumb/protocol";

export type RelayEnv = Record<string, never>;

interface WorkerExports {
  RelayRoom: DurableObjectNamespace<RelayRoom>;
}

type WorkerCtx = ExecutionContext & { exports: WorkerExports };

const CORS_HEADERS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "content-type",
};

/**
 * Durable Object using Cloudflare WebSocket Hibernation API.
 * One isolated RelayRoom per `hostId`, so it scales horizontally while paying ~0 compute when idle.
 *
 * Strictly zero-knowledge for E2EE mode: only inspects `type`, `hostId`, and `deviceId`,
 * never decrypts or logs `payload`. Cloud STT, Auth, and Billing live in `apps/api` (`api.mumb.sh`).
 */
export class RelayRoom extends DurableObject<RelayEnv> {
  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
      return new Response("Expected WebSocket upgrade", { status: 426 });
    }

    const url = new URL(request.url);
    const hostId = url.searchParams.get("hostId") ?? "";
    const role = url.searchParams.get("role") === "host" ? "host" : "client";
    const deviceId = url.searchParams.get("deviceId") ?? "unknown";

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];

    const tags =
      role === "host"
        ? ["host", `host:${hostId}`]
        : ["client", `host:${hostId}`, `dev:${deviceId}`];
    this.ctx.acceptWebSocket(server, tags);

    if (role === "host") {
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
        hostId,
        hostOnline: true,
      });
      this.sendOnlineClientsToHost(server, hostId);
    } else {
      const hostOnline = this.ctx.getWebSockets("host").length > 0;
      server.send(
        JSON.stringify({
          type: "peer_status",
          hostId,
          hostOnline,
        } satisfies WireMessage),
      );
      if (deviceId && deviceId !== "unknown") {
        this.broadcastToHosts({
          type: "client_status",
          hostId,
          deviceId,
          online: true,
        });
      }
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
      this.sendOnlineClientsToHost(ws, msg.hostId);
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
      if (msg.deviceId) {
        this.broadcastToHosts({
          type: "client_status",
          hostId: msg.hostId,
          deviceId: msg.deviceId,
          online: true,
        });
      }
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
        for (const clientWs of this.ctx.getWebSockets("client")) {
          clientWs.send(text);
        }
      }
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const tags = this.ctx.getTags(ws);
    const hostTag = tags.find((t) => t.startsWith("host:"));
    const hostId = hostTag ? hostTag.slice("host:".length) : "";
    if (tags.includes("host")) {
      const remainingHosts = this.ctx.getWebSockets("host").filter((s) => s !== ws);
      if (remainingHosts.length === 0) {
        this.broadcastToClients({
          type: "peer_status",
          hostId,
          hostOnline: false,
        });
      }
    } else {
      const devTag = tags.find((t) => t.startsWith("dev:"));
      const deviceId = devTag ? devTag.slice("dev:".length) : "";
      if (deviceId && deviceId !== "unknown") {
        const remaining = this.ctx.getWebSockets(`dev:${deviceId}`).filter((s) => s !== ws);
        if (remaining.length === 0) {
          this.broadcastToHosts({
            type: "client_status",
            hostId,
            deviceId,
            online: false,
          });
        }
      }
    }
  }

  private sendOnlineClientsToHost(hostWs: WebSocket, hostId: string): void {
    const seen = new Set<string>();
    for (const clientWs of this.ctx.getWebSockets("client")) {
      const devTag = this.ctx.getTags(clientWs).find((t) => t.startsWith("dev:"));
      const deviceId = devTag ? devTag.slice("dev:".length) : "";
      if (!deviceId || deviceId === "unknown" || seen.has(deviceId)) continue;
      seen.add(deviceId);
      try {
        hostWs.send(
          JSON.stringify({
            type: "client_status",
            hostId,
            deviceId,
            online: true,
          } satisfies WireMessage),
        );
      } catch {
        // ignore
      }
    }
  }

  private broadcastToHosts(msg: WireMessage): void {
    const serialized = JSON.stringify(msg);
    for (const hostWs of this.ctx.getWebSockets("host")) {
      try {
        hostWs.send(serialized);
      } catch {
        // ignore closed sockets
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

export default {
  async fetch(request: Request, _env: RelayEnv, ctx: WorkerCtx): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname === "/health") {
      return Response.json({ ok: true }, { headers: CORS_HEADERS });
    }

    if (url.pathname === "/ws") {
      const hostId = url.searchParams.get("hostId");
      if (!hostId || hostId.length > 64) {
        return new Response("Missing or invalid hostId query param", { status: 400 });
      }
      const stub = ctx.exports.RelayRoom.getByName(hostId);
      return stub.fetch(request);
    }

    return Response.json({ ok: true }, { headers: CORS_HEADERS });
  },
};
