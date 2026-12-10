#!/usr/bin/env bun
import QRCode from "qrcode";
import { CleanupEngine } from "./cleanup";
import { HISTORY_PATH } from "./history";
import { MumbDaemon } from "./server";
import { loadOrCreateConfig } from "./state";
import { WhisperEngine } from "./whisper";

const PORT = Number(process.env.MUMB_PORT ?? 8765);
const RELAY_URL = process.env.MUMB_RELAY_URL;
const APP_URL = process.env.MUMB_APP_URL;
const ENABLE_PASTE = !process.argv.includes("--no-paste");
const NO_WHISPER = process.argv.includes("--no-whisper");
const NO_CLEANUP = process.argv.includes("--no-cleanup");

async function printPairingQr(daemon: MumbDaemon) {
  const { pairUrl } = daemon.createPairingSession();
  const qr = await QRCode.toString(pairUrl, { type: "terminal", small: true });
  console.log("\n📱 Escanea este QR con tu móvil para emparejar (E2EE, válido 5 min):\n");
  console.log(qr);
  console.log(`🔗 URL directa: ${pairUrl}`);
  console.log(
    "   (La 1ª vez en el móvil acepta el certificado TLS local: 'Avanzado -> Continuar')\n",
  );
}

async function main() {
  const config = await loadOrCreateConfig();
  const whisper = new WhisperEngine();
  const cleanup = new CleanupEngine();

  const shutdown = () => {
    whisper.stop();
    cleanup.stop();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  // Boot whisper-server and llama-server in parallel on Metal
  await Promise.all([
    NO_WHISPER ? Promise.resolve(false) : whisper.start(),
    NO_CLEANUP ? Promise.resolve(false) : cleanup.start(),
  ]);

  const daemon = new MumbDaemon(config, {
    port: PORT,
    relayUrl: RELAY_URL,
    appUrl: APP_URL,
    enablePaste: ENABLE_PASTE,
    whisper,
    cleanup,
  });

  await daemon.init();
  daemon.start();

  const pairedCount = Object.keys(config.pairedDevices).length;
  console.log(`\n🎙️  Mumb Daemon activo`);
  console.log(`   Host:      ${config.hostName} (${config.hostId})`);
  console.log(`   LAN:       ${daemon.lanBaseUrl}`);
  console.log(`   Relay:     ${RELAY_URL ?? "(desactivado; define MUMB_RELAY_URL para usarlo)"}`);
  console.log(`   Whisper:   ${whisper.isReady ? "ON (whisper.cpp Metal, beam=5, -sns)" : "OFF"}`);
  console.log(`   Limpieza:  ${cleanup.isReady ? "ON (Qwen2.5-1.5B Metal)" : "OFF"}`);
  console.log(`   Pegado:    ${ENABLE_PASTE ? "ON (Cmd+V al cursor)" : "OFF (--no-paste)"}`);
  console.log(`   Historial: ${HISTORY_PATH}`);
  console.log(`   Móviles emparejados: ${pairedCount}`);

  if (pairedCount === 0 || process.argv.includes("--pair")) {
    await printPairingQr(daemon);
  } else {
    console.log(`\n🔗 Tu móvil ya está emparejado — recarga ${daemon.lanBaseUrl}`);
    console.log("   (o pulsa [p] + Enter para generar un nuevo QR)\n");
  }

  console.log("⌨️  [p] + Enter = nuevo QR | Ctrl+C = salir");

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
