import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, hostname, networkInterfaces } from "node:os";
import { join } from "node:path";
import { generateIdentityKeyPair, randomToken, type SerializedKeyPair } from "@subvox/protocol";

export interface PairedDevice {
  deviceId: string;
  deviceName: string;
  publicKeyJwk: JsonWebKey;
  pairedAt: string;
}

export interface DaemonConfig {
  hostId: string;
  hostName: string;
  keyPair: SerializedKeyPair;
  pairedDevices: Record<string, PairedDevice>;
}

export const SUBVOX_DIR = join(homedir(), ".subvox");
const CONFIG_PATH = join(SUBVOX_DIR, "daemon.json");
const TLS_CERT_PATH = join(SUBVOX_DIR, "tls.crt");
const TLS_KEY_PATH = join(SUBVOX_DIR, "tls.key");
const TLS_IP_PATH = join(SUBVOX_DIR, "tls.ip");

export function ensureSubvoxDir(): void {
  if (!existsSync(SUBVOX_DIR)) {
    mkdirSync(SUBVOX_DIR, { recursive: true, mode: 0o700 });
  }
}

export async function loadOrCreateConfig(): Promise<DaemonConfig> {
  ensureSubvoxDir();
  if (existsSync(CONFIG_PATH)) {
    return JSON.parse(readFileSync(CONFIG_PATH, "utf8")) as DaemonConfig;
  }
  const config: DaemonConfig = {
    hostId: `host_${randomToken(8)}`,
    hostName: hostname().replace(/\.local$/, ""),
    keyPair: await generateIdentityKeyPair(),
    pairedDevices: {},
  };
  saveConfig(config);
  return config;
}

export function saveConfig(config: DaemonConfig): void {
  ensureSubvoxDir();
  writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), { mode: 0o600 });
}

export function getLanIp(): string {
  const nets = networkInterfaces();
  // Prefer en0 (macOS Wi-Fi) first, then any private IPv4
  const preferredOrder = ["en0", "en1", ...Object.keys(nets)];
  for (const name of preferredOrder) {
    const addrs = nets[name];
    if (!addrs) continue;
    for (const addr of addrs) {
      if (addr.family === "IPv4" && !addr.internal) {
        return addr.address;
      }
    }
  }
  return "127.0.0.1";
}

export function ensureTlsCert(lanIp: string): { cert: string; key: string } {
  ensureSubvoxDir();
  const prevIp = existsSync(TLS_IP_PATH) ? readFileSync(TLS_IP_PATH, "utf8").trim() : "";
  if (existsSync(TLS_CERT_PATH) && existsSync(TLS_KEY_PATH) && prevIp === lanIp) {
    return {
      cert: readFileSync(TLS_CERT_PATH, "utf8"),
      key: readFileSync(TLS_KEY_PATH, "utf8"),
    };
  }

  const sanConf = join(SUBVOX_DIR, "openssl.cnf");
  writeFileSync(
    sanConf,
    `[req]
default_bits = 2048
prompt = no
default_md = sha256
distinguished_name = dn
x509_extensions = v3_req

[dn]
CN = Subvox Local Daemon

[v3_req]
subjectAltName = @alt_names

[alt_names]
DNS.1 = localhost
IP.1 = 127.0.0.1
IP.2 = ${lanIp}
`,
    { mode: 0o600 },
  );

  const proc = Bun.spawnSync([
    "openssl",
    "req",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-keyout",
    TLS_KEY_PATH,
    "-out",
    TLS_CERT_PATH,
    "-days",
    "365",
    "-config",
    sanConf,
  ]);
  if (proc.exitCode !== 0) {
    throw new Error(`Failed to generate local TLS cert: ${proc.stderr.toString()}`);
  }
  writeFileSync(TLS_IP_PATH, lanIp, { mode: 0o600 });

  return {
    cert: readFileSync(TLS_CERT_PATH, "utf8"),
    key: readFileSync(TLS_KEY_PATH, "utf8"),
  };
}
