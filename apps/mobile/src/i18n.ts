export type UiLang = "en" | "es";

const UI_LANG_KEY = "mumb_ui_lang_v1";

const en = {
  starting: "Starting",
  connectedVia: "Connected · {mode}",
  notPaired: "Cloud demo",
  cloudReadyPro: "Pro · Ready",
  cloudReadyFree: "Cloud · Ready",
  pairTitle: "Cloud demo",
  proCloudTitle: "Pro · Cloud AI",
  freeCloudTitle: "Cloud AI",
  notPairedHint: "Hold the button and whisper close to the mic. Release to see the text here. Try 5 cloud dictations a day, up to 30 seconds each.",
  proCloudHint: "Dictate directly here with Pro Cloud AI, or install Mumb on your Mac to paste straight at your cursor.",
  freeCloudHint: "Dictate directly here with Cloud AI, or install Mumb on your Mac for unlimited local Whisper.",
  installLink: "Pair computer",
  pairComputer: "Pair a computer",
  pairPanelTitle: "Pair a computer",
  pairPanelSub: "Run this in your Mac or Linux terminal, then scan the QR code with your phone camera to paste straight at your cursor.",
  close: "Close",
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
  output: "Output",
  outputCursor: "Cursor",
  outputWeb: "Web",
  auto: "Auto",
  cleanup: "AI cleanup",
  autoEnter: "Auto Enter",
  on: "On",
  off: "Off",
  holdToWhisper: "Hold to whisper",
  doubleTapHint: "Double-tap to lock",
  desktopHint: "Double-click or Space to lock",
  pairRequiredHint: "Pair your computer to dictate with local AI",
  recording: "Recording",
  transcribing: "Transcribing...",
  releaseToSend: "Release to send",
  tapStopToSend: "Tap Stop when done",
  pressStopToSend: "Click Stop or press Space when done",
  stop: "Stop",
  cancel: "Cancel",
  sent: "Sent",
  transcriptTitle: "Transcript",
  transcriptBadgeCloud: "Cloud AI · Demo",
  transcriptBadgeDemoQuota: "Demo · {remaining}/{limit} left",
  transcriptBadgeFreeQuota: "Cloud · {min} min left",
  transcriptBadgePro: "Pro · Cloud AI",
  transcriptBadgeWeb: "Local AI · Web",
  transcriptBadgeCursor: "Local AI · Cursor + Web",
  transcriptEmpty: "Speak and your local AI transcript stays here to edit or copy.",
  transcriptEmptyUnpaired: "Speak to transcribe with Cloud AI right here. Sign in for more quota or pair your computer for unlimited local Whisper.",
  transcriptEmptySignedIn: "Speak to transcribe with Cloud AI right here. Pair your Mac anytime for local Whisper and cursor paste.",
  transcriptEmptyPro: "Speak to transcribe with Pro Cloud AI right here. Pair your Mac anytime for local Whisper and cursor paste.",
  cloudNoSpeech: "No speech detected. Hold the mic closer and speak or whisper clearly.",
  cloudSilentMic: "Microphone sent silence. Check mic permission or input source and try again.",
  cloudRateLimit: "Rate limit reached. Wait a moment or pair your computer for unlimited local Whisper.",
  cloudDemoLimit: "You've used today's 5 dictations.",
  cloudQuotaExceeded: "You've used this month's cloud dictation time.",
  quotaGateDemoBadge: "Demo finished · 5/5",
  quotaGateDemoTitle: "Sign in to keep dictating",
  quotaGateDemoBody: "You've used today's 5 free demo dictations. Create a free account for 5 min/month in the cloud, or pair your computer for unlimited local Whisper.",
  quotaGateDemoCta: "Sign in / Create account",
  quotaGateFreeBadge: "Monthly quota used",
  quotaGateMonthlyTitle: "Monthly limit reached",
  quotaGateMonthlyBody: "Your cloud time resets next month. You can still dictate locally with a paired computer.",
  quotaGateProTitle: "Keep dictating with Pro",
  quotaGateProDemoBody: "You've used today's 5 dictations. Get 10 hours a month with clips up to 2 minutes, or come back tomorrow for 5 more.",
  quotaGateProFreeBody: "You've used your 5 free minutes this month. Pro gives you 10 hours a month with clips up to 2 minutes.",
  quotaGateProCta: "Get Pro · $7/month",
  proOffer: "Get 10 hours a month with Pro · $7/month",
  quotaGateLocalCta: "Pair locally (free)",
  cloudTurnstileRequired: "Complete the verification below or sign in to continue.",
  cloudError: "Transcription error: {error}",
  account: "Account",
  profile: "Profile",
  admin: "Admin",
  signOut: "Log out",
  signingOut: "Logging out...",
  signIn: "Sign in",
  pro: "Pro",
  freePlan: "Free",
  copy: "Copy",
  copied: "Copied",
  clear: "Clear",
  raw: "Raw",
  historyTitle: "History",
  historyLocalNote: "Device only",
  historySourceCloud: "Cloud",
  historySourceLocal: "Local",
  historyDelete: "Delete entry",
  typeLabel: "Send typed text",
  typePlaceholder: "Text for your cursor",
  paste: "Paste",
  pasteEnter: "Paste and Enter",
  activity: "Activity",
  waiting: "Waiting for an encrypted connection.",
  readyCloudPro: "Ready · Pro Cloud AI active in browser.",
  readyCloudFree: "Ready · Cloud AI active in browser.",
  readyCloudDemo: "Ready · Cloud demo active in browser.",
  logSendingPair: "Sending pairing request to {host}.",
  logPaired: "Paired with {host}. Ready.",
  logPairError: "Pairing failed: {error}",
  unknown: "unknown",
  logConnected: "Connected to {host} in {ms} ms.",
  logDecryptFail: "Could not decrypt the reply from your computer.",
  logMicError: "Could not open the microphone: {error}",
  logTooShort: "Too short. Hold a little longer, or double-tap.",
  logCloudTranscribing: "Transcribing {s} s with Cloud Whisper ({lang}).",
  logCloudDone: "Cloud Whisper done ({ms} ms).",
  logRecordingCancelled: "Recording discarded.",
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
  notPaired: "Demo nube",
  cloudReadyPro: "Pro · Listo",
  cloudReadyFree: "Nube · Listo",
  pairTitle: "Demo en la nube",
  proCloudTitle: "Pro · IA en la nube",
  freeCloudTitle: "IA en la nube",
  notPairedHint: "Mantén pulsado el botón y susurra cerca del micro. Suelta para ver el texto aquí. Prueba 5 dictados al día en la nube, de hasta 30 segundos cada uno.",
  proCloudHint: "Dicta directamente aquí con IA Pro en la nube, o instala Mumb en tu Mac para pegar directo en el cursor.",
  freeCloudHint: "Dicta directamente aquí con IA en la nube, o instala Mumb en tu Mac para Whisper local ilimitado.",
  installLink: "Emparejar PC",
  pairComputer: "Emparejar ordenador",
  pairPanelTitle: "Emparejar un ordenador",
  pairPanelSub: "Ejecuta esto en la terminal de tu Mac o Linux y escanea el código QR con la cámara del móvil para pegar directo en tu cursor.",
  close: "Cerrar",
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
  output: "Destino",
  outputCursor: "Cursor",
  outputWeb: "Web",
  auto: "Auto",
  cleanup: "Limpieza IA",
  autoEnter: "Enter automático",
  on: "Sí",
  off: "No",
  holdToWhisper: "Mantén para susurrar",
  doubleTapHint: "Doble toque para fijar",
  desktopHint: "Doble clic o Espacio para fijar",
  pairRequiredHint: "Empareja tu ordenador para dictar con IA local",
  recording: "Grabando",
  transcribing: "Transcribiendo...",
  releaseToSend: "Suelta para enviar",
  tapStopToSend: "Pulsa Parar al terminar",
  pressStopToSend: "Pulsa Parar o Espacio al terminar",
  stop: "Parar",
  cancel: "Cancelar",
  sent: "Enviado",
  transcriptTitle: "Transcripción",
  transcriptBadgeCloud: "IA nube · Demo",
  transcriptBadgeDemoQuota: "Demo · {remaining}/{limit} libres",
  transcriptBadgeFreeQuota: "Nube · {min} min libres",
  transcriptBadgePro: "Pro · IA nube",
  transcriptBadgeWeb: "IA local · Web",
  transcriptBadgeCursor: "IA local · Cursor + Web",
  transcriptEmpty: "Lo que dictes con IA local se queda aquí para editarlo o copiarlo.",
  transcriptEmptyUnpaired: "Habla para transcribir aquí con IA en la nube. Inicia sesión para más cuota o empareja tu ordenador para Whisper local ilimitado.",
  transcriptEmptySignedIn: "Habla para transcribir aquí con IA en la nube. Empareja tu Mac cuando quieras para Whisper local y pegado al cursor.",
  transcriptEmptyPro: "Habla para transcribir aquí con IA Pro en la nube. Empareja tu Mac cuando quieras para Whisper local y pegado al cursor.",
  cloudNoSpeech: "No se detectó voz. Acércate al micrófono y habla o susurra con claridad.",
  cloudSilentMic: "El micrófono devolvió silencio. Revisa el permiso de micro y vuelve a intentarlo.",
  cloudRateLimit: "Límite temporal alcanzado. Espera un momento o empareja tu ordenador para uso ilimitado en local.",
  cloudDemoLimit: "Has usado los 5 dictados de hoy.",
  cloudQuotaExceeded: "Has agotado tu tiempo de dictado en la nube de este mes.",
  quotaGateDemoBadge: "Demo completada · 5/5",
  quotaGateDemoTitle: "Inicia sesión para seguir dictando",
  quotaGateDemoBody: "Has usado los 5 dictados demo de hoy. Crea una cuenta gratis para tener 5 min/mes en la nube, o empareja tu ordenador para Whisper local ilimitado.",
  quotaGateDemoCta: "Entrar / Crear cuenta",
  quotaGateFreeBadge: "Cuota mensual agotada",
  quotaGateMonthlyTitle: "Has alcanzado el límite mensual",
  quotaGateMonthlyBody: "Tu cuota se renueva el mes que viene. Puedes seguir dictando en local si emparejas tu ordenador.",
  quotaGateProTitle: "Sigue dictando con Pro",
  quotaGateProDemoBody: "Has usado los 5 dictados de hoy. Con Pro tienes 10 horas al mes y grabaciones de hasta 2 minutos. Mañana tendrás otras 5 pruebas gratis.",
  quotaGateProFreeBody: "Has usado los 5 minutos gratuitos de este mes. Pro incluye 10 horas al mes y grabaciones de hasta 2 minutos.",
  quotaGateProCta: "Pasar a Pro · 7 $/mes",
  proOffer: "10 horas de dictado con Pro · 7 $/mes",
  quotaGateLocalCta: "Emparejar local (gratis)",
  cloudTurnstileRequired: "Completa la verificación o inicia sesión para continuar.",
  cloudError: "Error de transcripción: {error}",
  account: "Cuenta",
  profile: "Perfil",
  admin: "Admin",
  signOut: "Cerrar sesión",
  signingOut: "Saliendo...",
  signIn: "Entrar",
  pro: "Pro",
  freePlan: "Gratis",
  copy: "Copiar",
  copied: "Copiado",
  clear: "Limpiar",
  raw: "Original",
  historyTitle: "Historial",
  historyLocalNote: "Solo en este dispositivo",
  historySourceCloud: "Nube",
  historySourceLocal: "Local",
  historyDelete: "Borrar entrada",
  typeLabel: "Enviar texto escrito",
  typePlaceholder: "Texto para tu cursor",
  paste: "Pegar",
  pasteEnter: "Pegar y Enter",
  activity: "Actividad",
  waiting: "Esperando una conexión cifrada.",
  readyCloudPro: "Listo · IA Pro en la nube activa en el navegador.",
  readyCloudFree: "Listo · IA en la nube activa en el navegador.",
  readyCloudDemo: "Listo · Demo en la nube activa en el navegador.",
  logSendingPair: "Enviando solicitud de emparejamiento a {host}.",
  logPaired: "Emparejado con {host}. Listo.",
  logPairError: "Error al emparejar: {error}",
  unknown: "desconocido",
  logConnected: "Conectado a {host} en {ms} ms.",
  logDecryptFail: "No se pudo descifrar la respuesta del ordenador.",
  logMicError: "No se pudo abrir el micrófono: {error}",
  logTooShort: "Demasiado corto. Mantén un poco más o haz doble toque.",
  logCloudTranscribing: "Transcribiendo {s} s con Whisper en la nube ({lang}).",
  logCloudDone: "Transcripción lista ({ms} ms).",
  logRecordingCancelled: "Grabación descartada.",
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
