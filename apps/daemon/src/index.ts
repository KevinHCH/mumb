#!/usr/bin/env bun
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import QRCode from "qrcode";
import { CleanupEngine } from "./cleanup";
import { HISTORY_PATH } from "./history";
import { MumbDaemon } from "./server";
import { ensureMumbDir, loadOrCreateConfig, MUMB_DIR } from "./state";
import { WhisperEngine } from "./whisper";

const VERSION = "0.1.0";
const DEFAULT_RELAY_URL = "wss://relay.mumb.sh/ws";
const DEFAULT_APP_URL = "https://mumb.sh/app";
const DEFAULT_BUNDLE_URL = "https://mumb.sh/downloads/mumb-daemon.mjs";
const LAUNCHD_LABEL = "sh.mumb.daemon";
const LAUNCHD_PLIST = join(homedir(), "Library", "LaunchAgents", `${LAUNCHD_LABEL}.plist`);
const DAEMON_LOG_PATH = join(MUMB_DIR, "daemon.log");

const args = process.argv.slice(2);
const cmd = args[0] && !args[0].startsWith("-") ? args[0] : "start";
const hasFlag = (flag: string) => args.includes(flag);

const PORT = Number(process.env.MUMB_PORT ?? 8765);
const LAN_ONLY = hasFlag("--lan-only");
const NO_RELAY = LAN_ONLY || hasFlag("--no-relay");
const RELAY_URL = NO_RELAY
  ? undefined
  : process.env.MUMB_RELAY_URL !== undefined
    ? process.env.MUMB_RELAY_URL || undefined
    : DEFAULT_RELAY_URL;
const APP_URL = LAN_ONLY
  ? undefined
  : process.env.MUMB_APP_URL !== undefined
    ? process.env.MUMB_APP_URL || undefined
    : DEFAULT_APP_URL;
const ENABLE_PASTE = !hasFlag("--no-paste");
const CLOUD_MODE = hasFlag("--cloud");
const NO_WHISPER = CLOUD_MODE || hasFlag("--no-whisper");
const NO_CLEANUP = CLOUD_MODE || hasFlag("--no-cleanup");
const FORCE_PAIR = cmd === "pair" || hasFlag("--pair");

function printHelp() {
  console.log(`Mumb v${VERSION} — Private whisper dictation from your phone to your cursor

Usage:
  mumb                            Start the daemon (prints QR on first run)
  mumb --cloud                    Lightweight mode: Cloud STT on phone + paste at cursor (~50 MB RAM)
  mumb start                      Same as 'mumb'
  mumb pair                       Show a fresh pairing QR (works even while background service runs)
  mumb service install            Run Mumb silently in the background on macOS login
  mumb service install --cloud    Run lightweight Cloud-paste background service (no local AI models)
  mumb service restart            Restart the macOS background service
  mumb service status             Check background service status
  mumb service uninstall          Stop and remove the macOS background service
  mumb restart                    Shorthand for 'mumb service restart'
  mumb logs                       Show recent daemon logs
  mumb update                     Download the latest Mumb daemon from mumb.sh
  mumb version                    Show version (-v, --version)
  mumb help                       Show this help (-h, --help)

Options:
  --cloud                         Cloud STT mode: skip local whisper/llama servers, paste at cursor only
  --pair                          Print a fresh pairing QR immediately
  --lan-only                      LAN only (disable relay and hosted mumb.sh/app URL)
  --no-relay                      Disable E2EE relay (LAN WebSocket only)
  --no-paste                      Transcribe only (do not paste at cursor)
  --no-whisper                    Start without local whisper-server
  --no-cleanup                    Start without local llama-server AI cleanup
  -v, -V, --version               Show version
  -h, --help                      Show this help
`);
}

function printVersion() {
  console.log(`mumb ${VERSION} (${process.platform}-${process.arch}, bun ${Bun.version})`);
}

function handleServiceCommand(sub: string | undefined) {
  if (process.platform !== "darwin") {
    console.error("Background service management is currently implemented for macOS (launchd).");
    process.exit(1);
  }
  const uid = process.getuid ? process.getuid() : 501;

  if (sub === "install") {
    ensureMumbDir();
    const bunBin = process.execPath;
    const bundlePath = join(MUMB_DIR, "bin", "mumb-daemon.mjs");
    const entry = existsSync(bundlePath) ? bundlePath : process.argv[1]!;
    mkdirSync(join(homedir(), "Library", "LaunchAgents"), { recursive: true });
    const forwardFlags = ["--cloud", "--lan-only", "--no-relay", "--no-paste", "--no-whisper", "--no-cleanup"].filter(
      (f) => hasFlag(f),
    );
    const programArgsXml = [bunBin, entry, ...forwardFlags]
      .map((a) => `    <string>${a}</string>`)
      .join("\n");
    const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${LAUNCHD_LABEL}</string>
  <key>ProgramArguments</key>
  <array>
${programArgsXml}
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>
    <string>/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:${join(homedir(), ".bun", "bin")}</string>
  </dict>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>StandardOutPath</key>
  <string>${DAEMON_LOG_PATH}</string>
  <key>StandardErrorPath</key>
  <string>${DAEMON_LOG_PATH}</string>
</dict>
</plist>
`;
    writeFileSync(LAUNCHD_PLIST, plist, "utf8");
    Bun.spawnSync(["launchctl", "bootout", `gui/${uid}`, LAUNCHD_PLIST]);
    const res = Bun.spawnSync(["launchctl", "bootstrap", `gui/${uid}`, LAUNCHD_PLIST]);
    if (res.exitCode !== 0) {
      console.error(`Failed to start launchd service: ${res.stderr.toString().trim()}`);
      process.exit(1);
    }
    const modeNote = CLOUD_MODE
      ? "Cloud STT + cursor paste (lightweight, no local AI models)"
      : NO_CLEANUP
        ? "Local Whisper (without AI cleanup)"
        : "Local Whisper + AI cleanup";
    console.log(`✅ Mumb background service installed and started (${LAUNCHD_LABEL}).`);
    console.log(`   Mode: ${modeNote}`);
    console.log(`   Logs: ${DAEMON_LOG_PATH}`);
    console.log("   Run 'mumb pair' anytime to print a fresh pairing QR.");
    console.log("   Note: If cursor paste asks for Accessibility permission, allow Bun/Terminal in System Settings -> Privacy & Security -> Accessibility.");
    return;
  }

  if (sub === "uninstall" || sub === "stop") {
    Bun.spawnSync(["launchctl", "bootout", `gui/${uid}`, LAUNCHD_PLIST]);
    if (existsSync(LAUNCHD_PLIST)) unlinkSync(LAUNCHD_PLIST);
    console.log("✅ Mumb background service stopped and removed.");
    return;
  }

  if (sub === "restart") {
    if (!existsSync(LAUNCHD_PLIST)) {
      console.error("⚪ Mumb background service is not installed yet. Run 'mumb service install' first.");
      process.exit(1);
    }
    const kick = Bun.spawnSync(["launchctl", "kickstart", "-k", `gui/${uid}/${LAUNCHD_LABEL}`]);
    if (kick.exitCode === 0) {
      console.log(`✅ Mumb background service restarted (${LAUNCHD_LABEL}).`);
      return;
    }
    Bun.spawnSync(["launchctl", "bootout", `gui/${uid}`, LAUNCHD_PLIST]);
    const boot = Bun.spawnSync(["launchctl", "bootstrap", `gui/${uid}`, LAUNCHD_PLIST]);
    if (boot.exitCode !== 0) {
      console.error(`Failed to restart launchd service: ${boot.stderr.toString().trim()}`);
      process.exit(1);
    }
    console.log(`✅ Mumb background service restarted (${LAUNCHD_LABEL}).`);
    return;
  }

  if (sub === "status") {
    const res = Bun.spawnSync(["launchctl", "print", `gui/${uid}/${LAUNCHD_LABEL}`]);
    if (res.exitCode === 0) {
      console.log(`✅ Mumb background service is loaded (${LAUNCHD_LABEL}).`);
      console.log(`   Logs: ${DAEMON_LOG_PATH}`);
    } else {
      console.log("⚪ Mumb background service is not installed or not running.");
    }
    return;
  }

  console.log("Usage: mumb service [install | restart | status | uninstall]");
}

async function handleUpdate() {
  ensureMumbDir();
  const binDir = join(MUMB_DIR, "bin");
  mkdirSync(binDir, { recursive: true });
  const target = join(binDir, "mumb-daemon.mjs");
  const url = process.env.MUMB_BUNDLE_URL || DEFAULT_BUNDLE_URL;
  console.log(`⬇️  Downloading latest Mumb daemon from ${url}...`);
  const res = await fetch(url);
  if (!res.ok) {
    console.error(`❌ Update failed: HTTP ${res.status}`);
    process.exit(1);
  }
  const code = await res.text();
  if (!code || code.length < 1000) {
    console.error("❌ Downloaded bundle looks invalid.");
    process.exit(1);
  }
  writeFileSync(target, code, "utf8");
  console.log(`✅ Updated ${target} (${Math.round(code.length / 1024)} KB).`);
  if (process.platform === "darwin" && existsSync(LAUNCHD_PLIST)) {
    const uid = process.getuid ? process.getuid() : 501;
    const loaded = Bun.spawnSync(["launchctl", "print", `gui/${uid}/${LAUNCHD_LABEL}`]);
    if (loaded.exitCode === 0) {
      Bun.spawnSync(["launchctl", "kickstart", "-k", `gui/${uid}/${LAUNCHD_LABEL}`]);
      console.log("🔄 Restarted Mumb background service.");
    }
  }
}

function handleLogs() {
  if (!existsSync(DAEMON_LOG_PATH)) {
    console.log(`No log file yet at ${DAEMON_LOG_PATH}.`);
    return;
  }
  const lines = readFileSync(DAEMON_LOG_PATH, "utf8").split("\n");
  console.log(lines.slice(-50).join("\n"));
}

async function printQrFromUrl(pairUrl: string, sttMode?: string) {
  const qr = await QRCode.toString(pairUrl, { type: "terminal", small: true });
  const modeLabel = sttMode === "cloud" ? "Cloud STT + Cursor paste" : "Local Whisper + Cursor paste";
  console.log(`\n📱 Scan this QR with your phone to pair (${modeLabel}, E2EE, valid 15 min):\n`);
  console.log(qr);
  console.log(`🔗 Pair URL: ${pairUrl}`);
  if (!APP_URL) {
    console.log("   (First time on LAN: accept the local TLS cert in your phone browser)");
  }
  console.log("");
}

async function printPairingQr(daemon: MumbDaemon) {
  const { pairUrl } = daemon.createPairingSession();
  await printQrFromUrl(pairUrl, daemon.sttMode);
}

async function requestRunningDaemonPair(hostId: string): Promise<{ pairUrl: string; sttMode?: string } | null> {
  try {
    const res = await fetch(`https://127.0.0.1:${PORT}/local-pair`, {
      method: "POST",
      headers: { "x-mumb-host-id": hostId },
      tls: { rejectUnauthorized: false },
    } as RequestInit);
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; pairUrl?: string; sttMode?: string };
    if (data.ok && data.pairUrl) {
      return { pairUrl: data.pairUrl, sttMode: data.sttMode };
    }
    return null;
  } catch {
    return null;
  }
}

async function main() {
  if (hasFlag("--help") || hasFlag("-h") || cmd === "help") {
    printHelp();
    return;
  }
  if (hasFlag("--version") || hasFlag("-v") || hasFlag("-V") || cmd === "version") {
    printVersion();
    return;
  }
  if (cmd === "service") {
    handleServiceCommand(args[1]);
    return;
  }
  if (cmd === "restart") {
    handleServiceCommand("restart");
    return;
  }
  if (cmd === "update") {
    await handleUpdate();
    return;
  }
  if (cmd === "logs") {
    handleLogs();
    return;
  }
  if (cmd !== "start" && cmd !== "pair") {
    console.error(`Unknown command: "${cmd}". Run 'mumb help' for usage.`);
    process.exit(1);
  }

  const config = await loadOrCreateConfig();

  // If the user ran 'mumb pair' while the background service is already running,
  // request a live pairing QR from the running daemon instead of colliding on the port.
  if (cmd === "pair") {
    const live = await requestRunningDaemonPair(config.hostId);
    if (live) {
      console.log(`🎙️  Connected to running Mumb daemon (${config.hostName})`);
      await printQrFromUrl(live.pairUrl, live.sttMode);
      return;
    }
  }

  const whisper = new WhisperEngine();
  const cleanup = new CleanupEngine();

  const shutdown = () => {
    whisper.stop();
    cleanup.stop();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  // Boot whisper-server and llama-server in parallel on Metal (skipped in --cloud mode)
  await Promise.all([
    NO_WHISPER ? Promise.resolve(false) : whisper.start(),
    NO_CLEANUP ? Promise.resolve(false) : cleanup.start(),
  ]);

  const daemon = new MumbDaemon(config, {
    port: PORT,
    relayUrl: RELAY_URL,
    appUrl: APP_URL,
    enablePaste: ENABLE_PASTE,
    sttMode: CLOUD_MODE ? "cloud" : undefined,
    whisper,
    cleanup,
  });

  await daemon.init();
  daemon.start();

  const pairedCount = Object.keys(config.pairedDevices).length;
  console.log(`\n🎙️  Mumb Daemon v${VERSION} ready`);
  console.log(`   Host:      ${config.hostName} (${config.hostId})`);
  console.log(`   Mode:      ${daemon.sttMode === "cloud" ? "Cloud STT + Cursor paste (lightweight, 0 local models)" : "Local Whisper + Cursor paste"}`);
  console.log(`   App:       ${APP_URL ?? daemon.lanBaseUrl}`);
  console.log(`   LAN:       ${daemon.lanBaseUrl}`);
  console.log(`   Relay:     ${RELAY_URL ?? "off (--lan-only)"}`);
  console.log(`   Whisper:   ${whisper.isReady ? "ON (whisper.cpp Metal, beam=5, -sns)" : CLOUD_MODE ? "OFF (--cloud)" : "OFF (install whisper-cpp + model)"}`);
  console.log(`   Cleanup:   ${cleanup.isReady ? "ON (Qwen2.5-1.5B Metal)" : CLOUD_MODE ? "OFF (--cloud)" : "OFF (optional)"}`);
  console.log(`   Paste:     ${ENABLE_PASTE ? "ON (Cmd+V at active cursor)" : "OFF (--no-paste)"}`);
  console.log(`   History:   ${HISTORY_PATH}`);
  console.log(`   Phones:    ${pairedCount} paired`);

  if (pairedCount === 0 || FORCE_PAIR) {
    await printPairingQr(daemon);
  } else {
    console.log(`\n🔗 Your phone is already paired. Open ${APP_URL ?? daemon.lanBaseUrl}`);
    console.log("   (or press [p] + Enter to show a fresh QR)\n");
  }

  console.log("⌨️  [p] + Enter = fresh QR | Ctrl+C = quit");

  if (process.stdin.isTTY) {
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", async (chunk: string) => {
      if (chunk.trim().toLowerCase() === "p") {
        await printPairingQr(daemon);
      }
    });
  }
}

main().catch((err) => {
  console.error("❌ Mumb Daemon error:", err);
  process.exit(1);
});
