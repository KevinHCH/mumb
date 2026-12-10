export type UiLang = "en" | "es";

const UI_LANG_KEY = "mumb_ui_lang_v1";

const en = {
  starting: "Starting",
  connectedVia: "Connected · {mode}",
  notPaired: "Not paired",
  pairTitle: "Pair this phone",
  notPairedHint: "Run this on your computer, then scan the QR it prints.",
  desktopNote: "This screen is made for your phone. Open mumb.sh/app there to whisper.",
  cueStby: "Stby",
  cueGo: "Go",
  pairing: "Pairing",
  pairedSub: "Paired · {id}",
  unpair: "Unpair",
  connecting: "Connecting over {mode}",
  hostOffline: "Computer offline",
  disconnected: "Disconnected",
  pairRejected: "Pairing rejected",
  unpaired: "Unpaired",
  needsHttps: "Needs HTTPS",
  dictation: "Dictation",
  auto: "Auto",
  cleanup: "AI cleanup",
  autoEnter: "Auto Enter",
  on: "On",
  off: "Off",
  holdToWhisper: "Hold to whisper",
  releaseToSend: "Release to send",
  transcriptEmpty: "Hold the phone about 3 cm from your mouth and whisper. The text appears at your cursor.",
  raw: "Raw",
  typeLabel: "Send typed text",
  typePlaceholder: "Text for your cursor",
  paste: "Paste",
  pasteEnter: "Paste and Enter",
  activity: "Activity",
  waiting: "Waiting for an encrypted connection.",
  logSendingPair: "Sending pairing request to {host}.",
  logPaired: "Paired with {host}. Ready.",
  logPairError: "Pairing failed: {error}",
  unknown: "unknown",
  logConnected: "Connected to {host} in {ms} ms.",
  logDecryptFail: "Could not decrypt the reply from your computer.",
  logMicError: "Could not open the microphone: {error}",
  logTooShort: "Too short. Hold a little longer.",
  logTranscribing: "Transcribing {s} s ({lang}).",
  logSendingText: "Sending text.",
  logSendingTextEnter: "Sending text and Enter.",
  logUnpaired: "Computer removed. Scan a new QR to pair again.",
  logNeedsHttps: "Encryption needs a secure HTTPS page.",
  home: "Mumb home",
  language: "Interface language",
  theme: "Switch between light and dark",
} as const;

export type MsgKey = keyof typeof en;

const es: Record<MsgKey, string> = {
  starting: "Iniciando",
  connectedVia: "Conectado · {mode}",
  notPaired: "Sin emparejar",
  pairTitle: "Empareja este móvil",
  notPairedHint: "Ejecuta esto en tu ordenador y escanea el QR que muestra.",
  desktopNote: "Esta pantalla está pensada para el móvil. Abre mumb.sh/app en él para susurrar.",
  cueStby: "Prev",
  cueGo: "Va",
  pairing: "Emparejando",
  pairedSub: "Emparejado · {id}",
  unpair: "Desvincular",
  connecting: "Conectando por {mode}",
  hostOffline: "Ordenador desconectado",
  disconnected: "Desconectado",
  pairRejected: "Emparejamiento rechazado",
  unpaired: "Desvinculado",
  needsHttps: "Requiere HTTPS",
  dictation: "Dictado",
  auto: "Auto",
  cleanup: "Limpieza IA",
  autoEnter: "Enter automático",
  on: "Sí",
  off: "No",
  holdToWhisper: "Mantén para susurrar",
  releaseToSend: "Suelta para enviar",
  transcriptEmpty: "Acerca el móvil a unos 3 cm de la boca y susurra. El texto aparece en tu cursor.",
  raw: "Original",
  typeLabel: "Enviar texto escrito",
  typePlaceholder: "Texto para tu cursor",
  paste: "Pegar",
  pasteEnter: "Pegar y Enter",
  activity: "Actividad",
  waiting: "Esperando una conexión cifrada.",
  logSendingPair: "Enviando solicitud de emparejamiento a {host}.",
  logPaired: "Emparejado con {host}. Listo.",
  logPairError: "Error al emparejar: {error}",
  unknown: "desconocido",
  logConnected: "Conectado a {host} en {ms} ms.",
  logDecryptFail: "No se pudo descifrar la respuesta del ordenador.",
  logMicError: "No se pudo abrir el micrófono: {error}",
  logTooShort: "Demasiado corto. Mantén un poco más.",
  logTranscribing: "Transcribiendo {s} s ({lang}).",
  logSendingText: "Enviando texto.",
  logSendingTextEnter: "Enviando texto y Enter.",
  logUnpaired: "Ordenador eliminado. Escanea un QR nuevo para volver a emparejar.",
  logNeedsHttps: "El cifrado necesita una página segura HTTPS.",
  home: "Inicio de Mumb",
  language: "Idioma de la interfaz",
  theme: "Cambiar entre claro y oscuro",
};

const dictionaries: Record<UiLang, Record<MsgKey, string>> = { en, es };

function detectLang(): UiLang {
  try {
    const saved = localStorage.getItem(UI_LANG_KEY);
    if (saved === "en" || saved === "es") return saved;
  } catch {
    // storage unavailable
  }
  const nav = (navigator.languages?.[0] ?? navigator.language ?? "en").toLowerCase();
  return nav.startsWith("es") ? "es" : "en";
}

let current: UiLang = detectLang();

export function uiLang(): UiLang {
  return current;
}

export function t(key: MsgKey, vars: Record<string, string | number> = {}): string {
  const template = dictionaries[current][key] ?? en[key];
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? ""));
}

/** Fills every element that declares a translation key. */
export function applyStaticText(root: ParentNode = document) {
  document.documentElement.lang = current;
  root.querySelectorAll<HTMLElement>("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n as MsgKey);
  });
  root.querySelectorAll<HTMLInputElement>("[data-i18n-placeholder]").forEach((el) => {
    el.placeholder = t(el.dataset.i18nPlaceholder as MsgKey);
  });
  root.querySelectorAll<HTMLElement>("[data-i18n-label]").forEach((el) => {
    el.setAttribute("aria-label", t(el.dataset.i18nLabel as MsgKey));
  });
  root.querySelectorAll<HTMLButtonElement>("[data-ui-lang]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.uiLang === current));
  });
}

export function setUiLang(lang: UiLang) {
  current = lang;
  try {
    localStorage.setItem(UI_LANG_KEY, lang);
  } catch {
    // storage unavailable
  }
}
