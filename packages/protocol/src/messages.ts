import type { EncryptedPayload } from "./crypto";

/**
 * Payload encoded into the QR code URL fragment (#pair=<base64url>).
 * Never sent over HTTP; read solely by the mobile client.
 */
export type HostKind = "daemon" | "web";
export type HostSttMode = "local" | "cloud";

export interface QrPairingData {
  v: 1;
  hostId: string;
  hostName: string;
  hostPubKey: JsonWebKey;
  pairToken: string;
  lanUrl: string;
  relayUrl?: string;
  hostKind?: HostKind;
  sttMode?: HostSttMode;
}

/**
 * Outer WebSocket frames routed between Mobile <-> Relay/Daemon.
 * The relay only reads `type`, `hostId`, and `deviceId`, never `payload`.
 */
export type WireMessage =
  | {
      type: "host_hello";
      hostId: string;
    }
  | {
      type: "client_hello";
      hostId: string;
      deviceId: string;
    }
  | {
      type: "pair_request";
      hostId: string;
      deviceId: string;
      deviceName: string;
      devicePubKey: JsonWebKey;
      pairToken: string;
    }
  | {
      type: "pair_ack";
      hostId: string;
      deviceId: string;
      ok: boolean;
      error?: string;
    }
  | {
      type: "encrypted";
      hostId: string;
      deviceId: string;
      from: "client" | "host";
      payload: EncryptedPayload;
    }
  | {
      type: "peer_status";
      hostId: string;
      hostOnline: boolean;
    }
  | {
      type: "client_status";
      hostId: string;
      deviceId: string;
      online: boolean;
    };

/**
 * Decrypted application messages (strictly inside AES-256-GCM envelope).
 */
export type ClientToHostMessage =
  | {
      kind: "ping";
      ts: number;
    }
  | {
      kind: "text";
      text: string;
      autoEnter?: boolean;
      id: string;
    }
  | {
      kind: "audio";
      id: string;
      sampleRate: number;
      pcm16Base64: string; // Mono signed 16-bit PCM
      language?: "auto" | "es" | "en";
      autoEnter?: boolean;
      cleanup?: boolean;
      paste?: boolean;
    }
  | {
      kind: "audio_chunk";
      id: string;
      index: number;
      total: number;
      sampleRate: number;
      pcm16Base64: string; // Slice of mono signed 16-bit PCM
      language?: "auto" | "es" | "en";
      autoEnter?: boolean;
      cleanup?: boolean;
      paste?: boolean;
    };

export type HostToClientMessage =
  | {
      kind: "pong";
      ts: number;
      hostName: string;
      sttMode?: HostSttMode;
    }
  | {
      kind: "ack";
      id: string;
      status: "ok" | "error";
      transcript?: string;
      rawTranscript?: string;
      snrDb?: number;
      floorDb?: number;
      speechDb?: number;
      latencyMs?: number;
      detail?: string;
    };
