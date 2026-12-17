import type { ServerWebSocket } from "bun";
import type { WireMessage } from "@mumb/protocol";

interface SocketMeta {
  role?: "host" | "client";
  hostId?: string;
  deviceId?: string;
}

const PORT = Number(process.env.MUMB_RELAY_PORT ?? 8787);
const hosts = new Map<string, ServerWebSocket<SocketMeta>>();
const clients = new Map<string, Map<string, ServerWebSocket<SocketMeta>>>();

function notifyClients(hostId: string, hostOnline: boolean) {
  const room = clients.get(hostId);
  if (!room) return;
  const msg = JSON.stringify({ type: "peer_status", hostId, hostOnline } satisfies WireMessage);
  for (const ws of room.values()) {
    ws.send(msg);
  }
}

const server = Bun.serve<SocketMeta>({
  port: PORT,
  fetch(req, srv) {
    const url = new URL(req.url);
    if (url.pathname === "/health") {
      return Response.json({ ok: true, hosts: hosts.size });
    }
    if (url.pathname === "/ws") {
      if (srv.upgrade(req, { data: {} })) return;
      return new Response("WebSocket upgrade failed", { status: 400 });
    }
    return new Response("Mumb E2EE Blind Relay\n", { status: 200 });
  },
  websocket: {
    maxPayloadLength: 10 * 1024 * 1024, // 10 MB for longer whisper audio clips
    message(ws, raw) {
      let msg: WireMessage;
      try {
        msg = JSON.parse(typeof raw === "string" ? raw : new TextDecoder().decode(raw));
      } catch {
        return;
      }

      if (msg.type === "host_hello") {
        ws.data.role = "host";
        ws.data.hostId = msg.hostId;
        hosts.set(msg.hostId, ws);
        notifyClients(msg.hostId, true);
        const room = clients.get(msg.hostId);
        if (room) {
          for (const deviceId of room.keys()) {
            ws.send(
              JSON.stringify({
                type: "client_status",
                hostId: msg.hostId,
                deviceId,
                online: true,
              } satisfies WireMessage),
            );
          }
        }
        console.log(`[relay] host online: ${msg.hostId}`);
        return;
      }

      if (msg.type === "client_hello") {
        ws.data.role = "client";
        ws.data.hostId = msg.hostId;
        ws.data.deviceId = msg.deviceId;
        let room = clients.get(msg.hostId);
        if (!room) {
          room = new Map();
          clients.set(msg.hostId, room);
        }
        room.set(msg.deviceId, ws);
        ws.send(
          JSON.stringify({
            type: "peer_status",
            hostId: msg.hostId,
            hostOnline: hosts.has(msg.hostId),
          } satisfies WireMessage),
        );
        const hostWs = hosts.get(msg.hostId);
        if (hostWs) {
          hostWs.send(
            JSON.stringify({
              type: "client_status",
              hostId: msg.hostId,
              deviceId: msg.deviceId,
              online: true,
            } satisfies WireMessage),
          );
        }
        return;
      }

      // Forward client -> host blindly
      if (msg.type === "pair_request" || (msg.type === "encrypted" && msg.from === "client")) {
        const hostWs = hosts.get(msg.hostId);
        if (hostWs) {
          hostWs.send(JSON.stringify(msg));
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

      // Forward host -> client blindly
      if (msg.type === "pair_ack" || (msg.type === "encrypted" && msg.from === "host")) {
        const clientWs = clients.get(msg.hostId)?.get(msg.deviceId);
        if (clientWs) {
          clientWs.send(JSON.stringify(msg));
        }
      }
    },
    close(ws) {
      const { role, hostId, deviceId } = ws.data;
      if (role === "host" && hostId && hosts.get(hostId) === ws) {
        hosts.delete(hostId);
        notifyClients(hostId, false);
        console.log(`[relay] host offline: ${hostId}`);
      } else if (role === "client" && hostId && deviceId) {
        const room = clients.get(hostId);
        if (room?.get(deviceId) === ws) {
          room.delete(deviceId);
          if (room.size === 0) clients.delete(hostId);
          const hostWs = hosts.get(hostId);
          if (hostWs) {
            hostWs.send(
              JSON.stringify({
                type: "client_status",
                hostId,
                deviceId,
                online: false,
              } satisfies WireMessage),
            );
          }
        }
      }
    },
  },
});

console.log(`🔒 Mumb E2EE Blind Relay listening on ws://0.0.0.0:${server.port}/ws`);
