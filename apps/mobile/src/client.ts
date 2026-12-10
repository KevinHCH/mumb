import {
  decryptJson,
  deriveSharedAesKey,
  encryptJson,
  fromBase64Url,
  generateIdentityKeyPair,
  randomToken,
  toBase64Url,
  type ClientToHostMessage,
  type HostToClientMessage,
  type QrPairingData,
  type SerializedKeyPair,
  type WireMessage,
} from "@mumb/protocol";

interface StoredIdentity {
  deviceId: string;
  deviceName: string;
  keyPair: SerializedKeyPair;
}

interface StoredHost {
  hostId: string;
  hostName: string;
  hostPubKey: JsonWebKey;
  lanUrl: string;
  relayUrl?: string;
  paired: boolean;
}

const IDENTITY_KEY = "mumb_identity_v1";
const HOST_KEY = "mumb_host_v1";
const PREFS_KEY = "mumb_prefs_v1";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const statusPill = $<HTMLDivElement>("status-pill");
const statusText = $<HTMLSpanElement>("status-text");
const hostNameEl = $<HTMLDivElement>("host-name");
const hostSubEl = $<HTMLDivElement>("host-sub");
const unpairBtn = $<HTMLButtonElement>("unpair-btn");
const langSeg = $<HTMLDivElement>("lang-seg");
const cleanupBtn = $<HTMLButtonElement>("cleanup-btn");
const autoEnterBtn = $<HTMLButtonElement>("auto-enter-btn");
const pttBtn = $<HTMLButtonElement>("ptt-btn");
const pttLabel = $<HTMLSpanElement>("ptt-label");
const meterFill = $<HTMLDivElement>("meter-fill");
const transcriptBox = $<HTMLDivElement>("transcript-box");
const textInput = $<HTMLInputElement>("text-input");
const sendPasteBtn = $<HTMLButtonElement>("send-paste");
const sendEnterBtn = $<HTMLButtonElement>("send-enter");
const logEl = $<HTMLDivElement>("log");

let selectedLang: "auto" | "es" | "en" = "auto";
let cleanupEnabled = true;
let autoEnterEnabled = false;

function loadPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || "{}");
    if (saved.lang === "auto" || saved.lang === "es" || saved.lang === "en") {
      selectedLang = saved.lang;
    }
    if (typeof saved.cleanup === "boolean") {
      cleanupEnabled = saved.cleanup;
    }
    if (typeof saved.autoEnter === "boolean") {
      autoEnterEnabled = saved.autoEnter;
    }
  } catch {
    // ignore
  }
  renderPrefs();
}

function savePrefs() {
  localStorage.setItem(
    PREFS_KEY,
    JSON.stringify({ lang: selectedLang, cleanup: cleanupEnabled, autoEnter: autoEnterEnabled }),
  );
}

function renderPrefs() {
  langSeg.querySelectorAll("button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.lang === selectedLang);
  });
  cleanupBtn.classList.toggle("active", cleanupEnabled);
  cleanupBtn.textContent = cleanupEnabled ? "✨ IA: ON" : "✨ IA: OFF";
  autoEnterBtn.classList.toggle("active", autoEnterEnabled);
  autoEnterBtn.textContent = autoEnterEnabled ? "⏎ Enter: ON" : "⏎ Enter: OFF";
}

langSeg.addEventListener("click", (e) => {
  const target = (e.target as HTMLElement).closest("button");
  const lang = target?.dataset.lang as "auto" | "es" | "en" | undefined;
  if (!lang) return;
  selectedLang = lang;
  savePrefs();
  renderPrefs();
});

cleanupBtn.addEventListener("click", () => {
  cleanupEnabled = !cleanupEnabled;
  savePrefs();
  renderPrefs();
});

autoEnterBtn.addEventListener("click", () => {
  autoEnterEnabled = !autoEnterEnabled;
  savePrefs();
  renderPrefs();
});

function log(line: string) {
  const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  logEl.textContent = `[${time}] ${line}\n${logEl.textContent}`.slice(0, 1200);
}

function setStatus(state: "ok" | "warn" | "err", text: string) {
  statusPill.className = `pill ${state}`;
  statusText.textContent = text;
}

function setControlsEnabled(enabled: boolean) {
  pttBtn.disabled = !enabled;
  sendPasteBtn.disabled = !enabled;
  sendEnterBtn.disabled = !enabled;
}

async function getOrCreateIdentity(): Promise<StoredIdentity> {
  const raw = localStorage.getItem(IDENTITY_KEY);
  if (raw) return JSON.parse(raw) as StoredIdentity;
  const ua = navigator.userAgent;
  const deviceName = /iPhone/.test(ua)
    ? "iPhone"
    : /iPad/.test(ua)
      ? "iPad"
      : /Android/.test(ua)
        ? "Android"
        : "Mobile Browser";
  const identity: StoredIdentity = {
    deviceId: `dev_${randomToken(8)}`,
    deviceName,
    keyPair: await generateIdentityKeyPair(),
  };
  localStorage.setItem(IDENTITY_KEY, JSON.stringify(identity));
  return identity;
}

function parsePairingHash(): QrPairingData | null {
  const hash = location.hash;
  if (!hash.startsWith("#pair=")) return null;
  try {
    const encoded = hash.slice("#pair=".length);
    const json = new TextDecoder().decode(fromBase64Url(encoded));
    const parsed = JSON.parse(json) as QrPairingData;
    history.replaceState(null, "", location.pathname);
    return parsed;
  } catch {
    return null;
  }
}

let ws: WebSocket | null = null;
let sharedKey: CryptoKey | null = null;
let identity: StoredIdentity;
let currentHost: StoredHost | null = null;
let pendingPairToken: string | null = null;

async function sendEncrypted(msg: ClientToHostMessage) {
  if (!ws || ws.readyState !== WebSocket.OPEN || !sharedKey || !currentHost) return;
  const payload = await encryptJson(sharedKey, msg);
  const frame: WireMessage = {
    type: "encrypted",
    hostId: currentHost.hostId,
    deviceId: identity.deviceId,
    from: "client",
    payload,
  };
  ws.send(JSON.stringify(frame));
}

function updateHostCard() {
  if (!currentHost) {
    hostNameEl.textContent = "Sin emparejar";
    hostSubEl.textContent = "Escanea el QR de tu Mac para conectar";
    unpairBtn.style.display = "none";
    return;
  }
  hostNameEl.textContent = currentHost.hostName;
  hostSubEl.textContent = currentHost.paired
    ? `Emparejado E2EE · ${currentHost.hostId}`
    : "Emparejando...";
  unpairBtn.style.display = "inline-block";
}

function connectSocket(useRelay = false) {
  if (!currentHost) return;
  // When opened from a hosted HTTPS origin (e.g. Cloudflare Pages), prefer the HTTPS Relay
  // directly if available so self-signed LAN certs don't block the WebSocket handshake.
  const isHostedOrigin =
    location.hostname !== "localhost" &&
    !/^\d+\.\d+\.\d+\.\d+$/.test(location.hostname);
  const shouldUseRelay = Boolean(currentHost.relayUrl && (useRelay || isHostedOrigin));

  let url = shouldUseRelay ? currentHost.relayUrl! : currentHost.lanUrl;
  if (shouldUseRelay) {
    const u = new URL(url);
    u.searchParams.set("hostId", currentHost.hostId);
    u.searchParams.set("role", "client");
    u.searchParams.set("deviceId", identity.deviceId);
    url = u.toString();
  }
  const modeLabel = shouldUseRelay ? "Relay E2EE" : "LAN E2EE";
  setStatus("warn", `Conectando (${modeLabel})...`);
  setControlsEnabled(false);

  const socket = new WebSocket(url);
  ws = socket;

  let opened = false;
  const fallbackTimer =
    !shouldUseRelay && currentHost.relayUrl
      ? setTimeout(() => {
          if (!opened) {
            socket.close();
            connectSocket(true);
          }
        }, 2500)
      : null;

  socket.addEventListener("open", () => {
    opened = true;
    if (fallbackTimer) clearTimeout(fallbackTimer);

    socket.send(
      JSON.stringify({
        type: "client_hello",
        hostId: currentHost!.hostId,
        deviceId: identity.deviceId,
      } satisfies WireMessage),
    );

    if (pendingPairToken) {
      log(`Enviando solicitud de pairing E2EE a ${currentHost!.hostName}...`);
      socket.send(
        JSON.stringify({
          type: "pair_request",
          hostId: currentHost!.hostId,
          deviceId: identity.deviceId,
          deviceName: identity.deviceName,
          devicePubKey: identity.keyPair.publicKeyJwk,
          pairToken: pendingPairToken,
        } satisfies WireMessage),
      );
    } else if (currentHost!.paired) {
      setStatus("ok", modeLabel);
      setControlsEnabled(true);
      void sendEncrypted({ kind: "ping", ts: Date.now() });
    }
  });

  socket.addEventListener("message", async (ev) => {
    let msg: WireMessage;
    try {
      msg = JSON.parse(String(ev.data));
    } catch {
      return;
    }

    if (msg.type === "pair_ack") {
      if (msg.ok && currentHost) {
        pendingPairToken = null;
        currentHost.paired = true;
        localStorage.setItem(HOST_KEY, JSON.stringify(currentHost));
        updateHostCard();
        setStatus("ok", modeLabel);
        setControlsEnabled(true);
        log(`Emparejado E2EE con ${currentHost.hostName}. ¡Listo!`);
        void sendEncrypted({ kind: "ping", ts: Date.now() });
      } else {
        setStatus("err", "Pairing rechazado");
        log(`Error pairing: ${msg.error ?? "desconocido"}`);
      }
      return;
    }

    if (msg.type === "peer_status") {
      if (!msg.hostOnline) {
        setStatus("warn", "Mac desconectado");
        setControlsEnabled(false);
      } else if (currentHost?.paired) {
        setStatus("ok", modeLabel);
        setControlsEnabled(true);
      }
      return;
    }

    if (msg.type === "encrypted" && msg.from === "host" && sharedKey) {
      try {
        const inner = await decryptJson<HostToClientMessage>(sharedKey, msg.payload);
        if (inner.kind === "pong") {
          const rtt = Date.now() - inner.ts;
          setStatus("ok", `${modeLabel} · ${rtt} ms`);
          log(`Conectado (${rtt} ms) a ${inner.hostName}`);
        } else if (inner.kind === "ack") {
          if (inner.transcript) {
            transcriptBox.classList.remove("empty");
            transcriptBox.textContent = inner.transcript;
            if (inner.rawTranscript && inner.rawTranscript !== inner.transcript) {
              const rawDiv = document.createElement("div");
              rawDiv.className = "transcript-raw";
              rawDiv.textContent = `raw: ${inner.rawTranscript}`;
              transcriptBox.appendChild(rawDiv);
            }
          }
          log(`${inner.status === "ok" ? "✅" : "⚠️"} ${inner.detail ?? "OK"} (${inner.latencyMs ?? 0} ms)`);
        }
      } catch {
        log("⚠️ No se pudo descifrar respuesta del Mac");
      }
    }
  });

  socket.addEventListener("close", () => {
    if (ws !== socket) return;
    setStatus("err", "Desconectado");
    setControlsEnabled(false);
    setTimeout(() => connectSocket(useRelay), 2500);
  });
}

// --- Raw Whisper Mic Capture (noiseSuppression/AGC OFF so whispers aren't gated!) ---
let audioCtx: AudioContext | null = null;
let mediaStream: MediaStream | null = null;
let processor: ScriptProcessorNode | null = null;
let pcmChunks: Float32Array[] = [];
let isRecording = false;
let recordSampleRate = 48000;

async function startRecording() {
  if (isRecording || pttBtn.disabled) return;
  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: 1,
      },
    });
    const AudioContextCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new AudioContextCtor();
    recordSampleRate = audioCtx.sampleRate;
    const source = audioCtx.createMediaStreamSource(mediaStream);
    processor = audioCtx.createScriptProcessor(4096, 1, 1);
    pcmChunks = [];
    isRecording = true;

    processor.onaudioprocess = (e) => {
      if (!isRecording) return;
      const input = e.inputBuffer.getChannelData(0);
      pcmChunks.push(new Float32Array(input));
      let sum = 0;
      for (let i = 0; i < input.length; i++) sum += input[i]! * input[i]!;
      const db = 20 * Math.log10(Math.sqrt(sum / input.length) + 1e-12);
      const pct = Math.max(0, Math.min(100, (db + 65) * 1.8));
      meterFill.style.width = `${pct}%`;
    };

    source.connect(processor);
    processor.connect(audioCtx.destination);
    pttBtn.classList.add("recording");
    pttLabel.textContent = "Susurrando...";
  } catch (err) {
    log(`❌ Error abriendo micrófono: ${(err as Error).message}`);
  }
}

async function stopRecording() {
  if (!isRecording) return;
  isRecording = false;
  pttBtn.classList.remove("recording");
  pttLabel.textContent = "Mantén y susurra";
  meterFill.style.width = "0%";

  processor?.disconnect();
  mediaStream?.getTracks().forEach((t) => t.stop());
  await audioCtx?.close();
  processor = null;
  mediaStream = null;
  audioCtx = null;

  const totalLen = pcmChunks.reduce((acc, c) => acc + c.length, 0);
  if (totalLen < recordSampleRate * 0.2) {
    log("Grabación demasiado corta.");
    return;
  }

  const targetSr = 16000;
  const ratio = recordSampleRate / targetSr;
  const outLen = Math.floor(totalLen / ratio);
  const merged = new Float32Array(totalLen);
  let off = 0;
  for (const c of pcmChunks) {
    merged.set(c, off);
    off += c.length;
  }

  const pcm16 = new Int16Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const idx = Math.min(totalLen - 1, Math.floor(i * ratio));
    const s = Math.max(-1, Math.min(1, merged[idx]!));
    pcm16[i] = Math.round(s * 32767);
  }

  const bytes = new Uint8Array(pcm16.buffer);
  log(`Transcribiendo ${(outLen / targetSr).toFixed(1)}s (${selectedLang})...`);
  await sendEncrypted({
    kind: "audio",
    id: randomToken(6),
    sampleRate: targetSr,
    pcm16Base64: toBase64Url(bytes),
    language: selectedLang,
    autoEnter: autoEnterEnabled,
    cleanup: cleanupEnabled,
  });
}

pttBtn.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  pttBtn.setPointerCapture(e.pointerId);
  void startRecording();
});
pttBtn.addEventListener("pointerup", () => void stopRecording());
pttBtn.addEventListener("pointercancel", () => void stopRecording());

async function sendText(autoEnter: boolean) {
  const val = textInput.value.trim();
  if (!val) return;
  textInput.value = "";
  log(`Enviando texto E2EE${autoEnter ? " (+Enter)" : ""}...`);
  await sendEncrypted({
    kind: "text",
    id: randomToken(6),
    text: val,
    autoEnter,
  });
}

sendPasteBtn.addEventListener("click", () => void sendText(false));
sendEnterBtn.addEventListener("click", () => void sendText(true));
textInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") void sendText(false);
});

unpairBtn.addEventListener("click", () => {
  localStorage.removeItem(HOST_KEY);
  currentHost = null;
  sharedKey = null;
  ws?.close();
  updateHostCard();
  setControlsEnabled(false);
  setStatus("warn", "Desvinculado");
  log("Host desvinculado. Escanea un nuevo QR desde el Mac.");
});

async function boot() {
  loadPrefs();
  if (!window.crypto?.subtle) {
    setStatus("err", "Requiere HTTPS");
    log("❌ Web Crypto requiere contexto HTTPS seguro.");
    return;
  }

  identity = await getOrCreateIdentity();
  const qr = parsePairingHash();
  if (qr) {
    pendingPairToken = qr.pairToken;
    currentHost = {
      hostId: qr.hostId,
      hostName: qr.hostName,
      hostPubKey: qr.hostPubKey,
      lanUrl: qr.lanUrl,
      relayUrl: qr.relayUrl,
      paired: false,
    };
  } else {
    const saved = localStorage.getItem(HOST_KEY);
    if (saved) currentHost = JSON.parse(saved) as StoredHost;
  }

  updateHostCard();
  if (!currentHost) {
    setStatus("warn", "Escanea el QR");
    return;
  }

  sharedKey = await deriveSharedAesKey(identity.keyPair.privateKeyJwk, currentHost.hostPubKey);
  connectSocket(false);
}

void boot();
