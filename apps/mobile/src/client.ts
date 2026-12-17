import {
  decryptJson,
  deriveSharedAesKey,
  encodeWav16 as encodeWav16Bytes,
  encryptJson,
  enhanceWhisperPcm16,
  fromBase64Url,
  generateIdentityKeyPair,
  randomToken,
  toBase64Url,
  type ClientToHostMessage,
  type HostKind,
  type HostSttMode,
  type HostToClientMessage,
  type QrPairingData,
  type SerializedKeyPair,
  type WireMessage,
} from "@mumb/protocol";
import { AudioChunkAssembler, buildAudioMessages } from "./audio-chunks";
import { applyStaticText, setUiLang, t, type MsgKey, type UiLang } from "./i18n";
import { renderQrSvg } from "./qr";
import { wireThemeToggle } from "./theme";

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
  hostKind?: HostKind;
  sttMode?: HostSttMode;
  paired: boolean;
}

interface StoredWebPairedDevice {
  deviceId: string;
  deviceName: string;
  publicKeyJwk: JsonWebKey;
  pairedAt: string;
}

interface StoredWebHost {
  hostId: string;
  hostName: string;
  keyPair: SerializedKeyPair;
  pairedDevices: Record<string, StoredWebPairedDevice>;
  active: boolean;
}

const IDENTITY_KEY = "mumb_identity_v1";
const HOST_KEY = "mumb_host_v1";
const WEB_HOST_KEY = "mumb_web_host_v1";
const PREFS_KEY = "mumb_prefs_v1";
const HISTORY_KEY = "mumb_history_v1";
const MAX_HISTORY_ITEMS = 20;

const appRootEl = document.querySelector<HTMLElement>(".app");
const API_BASE_URL = (appRootEl?.dataset.apiUrl || "https://api.mumb.sh").replace(/\/$/, "");
const RELAY_BASE_URL = (appRootEl?.dataset.relayUrl || "wss://relay.mumb.sh/ws").trim();
const TURNSTILE_SITE_KEY = appRootEl?.dataset.turnstileSiteKey || "";
const CLOUD_TRANSCRIBE_URL = `${API_BASE_URL}/api/transcribe`;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const statusPill = $<HTMLDivElement>("status-pill");
const statusText = $<HTMLSpanElement>("status-text");
const hostSectionEl = document.getElementById("host-section") as HTMLElement | null;
const hostNameEl = $<HTMLDivElement>("host-name");
const hostSubEl = $<HTMLDivElement>("host-sub");
const pairOpenBtn = document.getElementById("pair-open-btn") as HTMLButtonElement | null;
const pairPanelEl = document.getElementById("pair-panel") as HTMLElement | null;
const pairCloseBtn = document.getElementById("pair-close-btn") as HTMLButtonElement | null;
const pairModeSeg = document.getElementById("pair-mode-seg") as HTMLDivElement | null;
const pairWebPane = document.getElementById("pair-web-pane") as HTMLElement | null;
const pairLocalPane = document.getElementById("pair-local-pane") as HTMLElement | null;
const webPairQrEl = document.getElementById("web-pair-qr") as HTMLElement | null;
const webPairUrlInput = document.getElementById("web-pair-url") as HTMLInputElement | null;
const webPairCopyBtn = document.getElementById("web-pair-copy") as HTMLButtonElement | null;
const webPairOpenLink = document.getElementById("web-pair-open") as HTMLAnchorElement | null;
const webPairRefreshBtn = document.getElementById("web-pair-refresh") as HTMLButtonElement | null;
const webPairStatusEl = document.getElementById("web-pair-status") as HTMLElement | null;
const pairCopyBtn = document.getElementById("pair-copy-btn") as HTMLButtonElement | null;
const pairCmdEl = document.getElementById("pair-cmd") as HTMLElement | null;
const pairCopyCloudBtn = document.getElementById("pair-copy-cloud-btn") as HTMLButtonElement | null;
const pairCmdCloudEl = document.getElementById("pair-cmd-cloud") as HTMLElement | null;
const unpairBtn = $<HTMLButtonElement>("unpair-btn");
const langSeg = $<HTMLDivElement>("lang-seg");
const outputSeg = document.getElementById("output-seg") as HTMLDivElement | null;
const cleanupBtn = $<HTMLButtonElement>("cleanup-btn");
const autoEnterBtn = $<HTMLButtonElement>("auto-enter-btn");
const accountLinkEl = document.getElementById("account-link") as HTMLAnchorElement | null;
const anonLangEl = document.getElementById("anon-lang") as HTMLDivElement | null;
const profileWrapEl = document.getElementById("profile-wrap") as HTMLDivElement | null;
const profileBtnEl = document.getElementById("profile-btn") as HTMLButtonElement | null;
const profileImgEl = document.getElementById("profile-img") as HTMLImageElement | null;
const profileInitialsEl = document.getElementById("profile-initials") as HTMLSpanElement | null;
const profileProDotEl = document.getElementById("profile-pro-dot") as HTMLSpanElement | null;
const profileMenuEl = document.getElementById("profile-menu") as HTMLDivElement | null;
const pmNameEl = document.getElementById("pm-name") as HTMLSpanElement | null;
const pmPlanEl = document.getElementById("pm-plan") as HTMLSpanElement | null;
const pmEmailEl = document.getElementById("pm-email") as HTMLSpanElement | null;
const pmPairEl = document.getElementById("pm-pair") as HTMLButtonElement | null;
const pmAdminEl = document.getElementById("pm-admin") as HTMLAnchorElement | null;
const pmLogoutEl = document.getElementById("pm-logout") as HTMLButtonElement | null;
const turnstileSlot = document.getElementById("turnstile-slot") as HTMLDivElement | null;
const quotaGateEl = document.getElementById("quota-gate") as HTMLDivElement | null;
const quotaGateBadgeEl = document.getElementById("quota-gate-badge") as HTMLElement | null;
const quotaGateTitleEl = document.getElementById("quota-gate-title") as HTMLElement | null;
const quotaGateBodyEl = document.getElementById("quota-gate-body") as HTMLElement | null;
const quotaGateCtaEl = document.getElementById("quota-gate-cta") as HTMLAnchorElement | null;
const quotaGateLocalEl = document.getElementById("quota-gate-local") as HTMLAnchorElement | null;
const proOfferEl = document.getElementById("pro-offer") as HTMLAnchorElement | null;
const pttArea = document.getElementById("ptt-area") as HTMLElement | null;
const pttStage = document.getElementById("ptt-stage") as HTMLElement | null;
const pttBtn = $<HTMLButtonElement>("ptt-btn");
const pttLabel = $<HTMLSpanElement>("ptt-label");
const pttHint = document.getElementById("ptt-hint") as HTMLSpanElement | null;
const pttTimer = document.getElementById("ptt-timer") as HTMLSpanElement | null;
const pttControls = document.getElementById("ptt-controls") as HTMLElement | null;
const pttStopBtn = document.getElementById("ptt-stop-btn") as HTMLButtonElement | null;
const pttCancelBtn = document.getElementById("ptt-cancel-btn") as HTMLButtonElement | null;
const meterFill = document.getElementById("meter-fill") as HTMLSpanElement | null;
const transcriptBox = $<HTMLTextAreaElement>("transcript-box");
const transcriptRawEl = document.getElementById("transcript-raw") as HTMLDivElement | null;
const transcriptBadge = document.getElementById("transcript-badge") as HTMLSpanElement | null;
const transcriptCopyBtn = document.getElementById("transcript-copy") as HTMLButtonElement | null;
const transcriptClearBtn = document.getElementById("transcript-clear") as HTMLButtonElement | null;
const historySection = document.getElementById("history-section") as HTMLElement | null;
const historyListEl = document.getElementById("history-list") as HTMLUListElement | null;
const historyCountEl = document.getElementById("history-count") as HTMLSpanElement | null;
const historyClearBtn = document.getElementById("history-clear") as HTMLButtonElement | null;
const textInput = $<HTMLInputElement>("text-input");
const sendPasteBtn = $<HTMLButtonElement>("send-paste");
const sendEnterBtn = $<HTMLButtonElement>("send-enter");
const activityDetailsEl = document.getElementById("activity-details") as HTMLDetailsElement | null;
const logEl = $<HTMLDivElement>("log");
const DEBUG_MODE = new URLSearchParams(location.search).get("debug") === "1";
if (activityDetailsEl) activityDetailsEl.hidden = !DEBUG_MODE;

let selectedLang: "auto" | "es" | "en" = "auto";
let selectedOutput: "cursor" | "web" = "cursor";
let cleanupEnabled = true;
let autoEnterEnabled = false;

function loadPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || "{}");
    if (saved.lang === "auto" || saved.lang === "es" || saved.lang === "en") {
      selectedLang = saved.lang;
    }
    if (saved.output === "cursor" || saved.output === "web") {
      selectedOutput = saved.output;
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

function savePrefs(syncCloud = true) {
  localStorage.setItem(
    PREFS_KEY,
    JSON.stringify({
      lang: selectedLang,
      output: selectedOutput,
      cleanup: cleanupEnabled,
      autoEnter: autoEnterEnabled,
    }),
  );
  if (syncCloud && cloudState.authenticated) {
    fetch(`${API_BASE_URL}/api/preferences`, {
      method: "PATCH",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        dictationLang: selectedLang,
        defaultOutput: selectedOutput,
        aiCleanup: cleanupEnabled,
        autoEnter: autoEnterEnabled,
      }),
    }).catch(() => {});
  }
}

function renderToggle(btn: HTMLButtonElement, enabled: boolean, labelKey: MsgKey) {
  btn.classList.toggle("active", enabled);
  btn.setAttribute("aria-pressed", String(enabled));
  const stateEl = btn.querySelector<HTMLElement>(".toggle-state");
  if (stateEl) {
    stateEl.textContent = enabled ? t("on") : t("off");
  } else {
    btn.textContent = `${t(labelKey)}: ${enabled ? t("on") : t("off")}`;
  }
}

function renderPrefs() {
  langSeg.querySelectorAll("button").forEach((btn) => {
    const active = btn.dataset.lang === selectedLang;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  outputSeg?.querySelectorAll("button").forEach((btn) => {
    const active = btn.dataset.output === selectedOutput;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  renderToggle(cleanupBtn, cleanupEnabled, "cleanup");
  renderToggle(autoEnterBtn, autoEnterEnabled, "autoEnter");
  autoEnterBtn.disabled = selectedOutput === "web";
  renderTranscriptUi();
  transcriptBox.classList.remove("fresh");
  void transcriptBox.offsetWidth;
  transcriptBox.classList.add("fresh");
  window.setTimeout(() => transcriptBox.classList.remove("fresh"), 900);
  if (!isPairedConnected()) {
    transcriptBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

langSeg.addEventListener("click", (e) => {
  const target = (e.target as HTMLElement).closest("button");
  const lang = target?.dataset.lang as "auto" | "es" | "en" | undefined;
  if (!lang) return;
  selectedLang = lang;
  savePrefs();
  renderPrefs();
});

outputSeg?.addEventListener("click", (e) => {
  const target = (e.target as HTMLElement).closest("button");
  const output = target?.dataset.output as "cursor" | "web" | undefined;
  if (!output) return;
  selectedOutput = output;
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
  const previous = logEl.dataset.empty === "false" ? logEl.textContent : "";
  logEl.dataset.empty = "false";
  logEl.textContent = `${time}  ${line}\n${previous}`.slice(0, 1200);
}

type StatusState = "ok" | "warn" | "err";
let lastStatus: { state: StatusState; key: MsgKey; vars: Record<string, string | number>; suffix: string } = {
  state: "warn",
  key: "starting",
  vars: {},
  suffix: "",
};

function setStatus(state: StatusState, key: MsgKey, vars: Record<string, string | number> = {}, suffix = "") {
  lastStatus = { state, key, vars, suffix };
  statusPill.className = `pill ${state}`;
  statusPill.dataset.state = state;
  statusText.textContent = `${t(key, vars)}${suffix}`;
}

function renderStatus() {
  setStatus(lastStatus.state, lastStatus.key, lastStatus.vars, lastStatus.suffix);
}

let hostConnected = false;

interface CloudQuota {
  tier: "anon" | "free" | "pro" | "comp";
  unit: "requests" | "seconds";
  used: number;
  limit: number;
  remaining: number;
  maxClipSec: number;
  unlimited?: boolean;
}
interface CloudUser {
  name: string;
  email: string;
  image: string | null;
}

interface CloudSessionState {
  proCheckout?: boolean;
  authenticated: boolean;
  isAdmin: boolean;
  user: CloudUser | null;
  plan: "anon" | "free" | "pro" | "comp";
  quota: CloudQuota | null;
  turnstileRequired: boolean;
  demoVerified: boolean;
  sessionLoaded: boolean;
}

let cloudState: CloudSessionState = {
  authenticated: false,
  isAdmin: false,
  user: null,
  plan: "anon",
  quota: null,
  turnstileRequired: Boolean(TURNSTILE_SITE_KEY),
  demoVerified: false,
  sessionLoaded: false,
};

interface TurnstileApi {
  render(
    container: HTMLElement,
    options: {
      sitekey: string;
      theme?: "light" | "dark" | "auto";
      size?: "normal" | "compact" | "flexible";
      callback?: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    },
  ): string;
  reset(widgetId?: string): void;
}

let turnstileToken = "";
let turnstileWidgetId: string | null = null;
let turnstileScriptLoading = false;
let turnstileTokenWaiters: Array<(token: string) => void> = [];

function resolveTurnstileWaiters(token: string) {
  const waiters = turnstileTokenWaiters;
  turnstileTokenWaiters = [];
  for (const resolve of waiters) resolve(token);
}

function waitForTurnstileToken(timeoutMs = 3000): Promise<string> {
  if (turnstileToken) return Promise.resolve(turnstileToken);
  return new Promise((resolve) => {
    let done = false;
    const finish = (tok: string) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      resolve(tok);
    };
    const timer = window.setTimeout(() => {
      turnstileTokenWaiters = turnstileTokenWaiters.filter((fn) => fn !== finish);
      finish("");
    }, timeoutMs);
    turnstileTokenWaiters.push(finish);
  });
}

function getTurnstileApi(): TurnstileApi | null {
  return (window as unknown as { turnstile?: TurnstileApi }).turnstile ?? null;
}

function getUserInitials(user: CloudUser | null): string {
  const source = (user?.name || user?.email || "M").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function setProfileMenuOpen(open: boolean) {
  if (!profileMenuEl || !profileBtnEl) return;
  profileMenuEl.hidden = !open;
  profileBtnEl.setAttribute("aria-expanded", String(open));
}

function renderAccountLink() {
  const isPro = cloudState.plan === "pro" || cloudState.plan === "comp";

  if (cloudState.authenticated && profileWrapEl) {
    if (accountLinkEl) accountLinkEl.hidden = true;
    if (anonLangEl) anonLangEl.hidden = true;
    profileWrapEl.hidden = false;

    const u = cloudState.user;
    const initials = getUserInitials(u);
    if (profileInitialsEl) profileInitialsEl.textContent = initials;
    if (profileImgEl) {
      if (u?.image) {
        if (profileImgEl.getAttribute("src") !== u.image) {
          profileImgEl.src = u.image;
        }
        profileImgEl.hidden = false;
        if (profileInitialsEl) profileInitialsEl.hidden = true;
      } else {
        profileImgEl.hidden = true;
        if (profileInitialsEl) profileInitialsEl.hidden = false;
      }
    }
    if (profileProDotEl) profileProDotEl.hidden = !isPro;
    if (pmNameEl) pmNameEl.textContent = u?.name || u?.email || t("account");
    if (pmEmailEl) pmEmailEl.textContent = u?.email || "";
    if (pmPlanEl) {
      pmPlanEl.textContent = isPro ? t("pro") : t("freePlan");
      pmPlanEl.classList.toggle("pro", isPro);
    }
    if (pmPairEl) pmPairEl.hidden = Boolean(currentHost);
    if (pmAdminEl) pmAdminEl.hidden = !cloudState.isAdmin;
    return;
  }

  if (profileWrapEl) profileWrapEl.hidden = true;
  setProfileMenuOpen(false);
  if (anonLangEl) anonLangEl.hidden = false;
  if (!accountLinkEl) return;
  accountLinkEl.hidden = false;
  if (!cloudState.authenticated) {
    accountLinkEl.textContent = t("signIn");
    accountLinkEl.classList.remove("pro");
  } else if (isPro) {
    accountLinkEl.textContent = t("pro");
    accountLinkEl.classList.add("pro");
  } else {
    accountLinkEl.textContent = t("account");
    accountLinkEl.classList.remove("pro");
  }
}

profileImgEl?.addEventListener("error", () => {
  if (profileImgEl) profileImgEl.hidden = true;
  if (profileInitialsEl) profileInitialsEl.hidden = false;
});

profileBtnEl?.addEventListener("click", (e) => {
  e.stopPropagation();
  const isOpen = profileMenuEl ? !profileMenuEl.hidden : false;
  setProfileMenuOpen(!isOpen);
});

document.addEventListener("click", (e) => {
  if (!profileWrapEl || !profileMenuEl || profileMenuEl.hidden) return;
  if (!profileWrapEl.contains(e.target as Node)) {
    setProfileMenuOpen(false);
  }
});

let selectedPairTab: "web" | "local" = "web";

function setPairTab(tab: "web" | "local") {
  selectedPairTab = tab;
  pairModeSeg?.querySelectorAll<HTMLButtonElement>("button").forEach((btn) => {
    const active = btn.dataset.pairTab === tab;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  if (pairWebPane) pairWebPane.hidden = tab !== "web";
  if (pairLocalPane) pairLocalPane.hidden = tab !== "local";
  if (tab === "web" && pairPanelEl && !pairPanelEl.hidden) {
    void ensureWebPairSession();
  }
}

function openPairPanel(tab: "web" | "local" = selectedPairTab) {
  if (!pairPanelEl) return;
  pairPanelEl.hidden = false;
  setPairTab(tab);
  pairPanelEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function closePairPanel() {
  if (!pairPanelEl) return;
  pairPanelEl.hidden = true;
  if (!hasWebHostPairedDevices()) {
    disconnectWebHost(false);
  }
}

pairModeSeg?.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button");
  const tab = btn?.dataset.pairTab;
  if (tab === "web" || tab === "local") {
    setPairTab(tab);
  }
});

pmPairEl?.addEventListener("click", () => {
  setProfileMenuOpen(false);
  openPairPanel("web");
});

pairOpenBtn?.addEventListener("click", () => {
  if (!pairPanelEl) return;
  if (pairPanelEl.hidden) {
    openPairPanel("web");
  } else {
    closePairPanel();
  }
});

pairCloseBtn?.addEventListener("click", () => {
  closePairPanel();
});

webPairCopyBtn?.addEventListener("click", async () => {
  const url = webPairUrlInput?.value?.trim() || webHostActivePair?.url || "";
  if (!url) return;
  try {
    await navigator.clipboard.writeText(url);
    webPairCopyBtn.textContent = t("copied");
    webPairCopyBtn.classList.add("copied");
    window.setTimeout(() => {
      webPairCopyBtn.classList.remove("copied");
      webPairCopyBtn.textContent = t("copyLink");
    }, 1600);
  } catch {
    webPairUrlInput?.focus();
    webPairUrlInput?.select();
  }
});

webPairUrlInput?.addEventListener("click", () => {
  webPairUrlInput.select();
});

webPairRefreshBtn?.addEventListener("click", () => {
  void createWebHostPairingSession();
});

pairCopyCloudBtn?.addEventListener("click", async () => {
  const cmd =
    pairCmdCloudEl?.textContent?.trim() ||
    "curl -fsSL https://mumb.sh/install.sh | bash -s -- --cloud && mumb --cloud";
  try {
    await navigator.clipboard.writeText(cmd);
    pairCopyCloudBtn.textContent = t("copied");
    pairCopyCloudBtn.classList.add("copied");
    window.setTimeout(() => {
      pairCopyCloudBtn.classList.remove("copied");
      pairCopyCloudBtn.textContent = t("copy");
    }, 1600);
  } catch {
    // ignore
  }
});

pairCopyBtn?.addEventListener("click", async () => {
  const cmd = pairCmdEl?.textContent?.trim() || "curl -fsSL https://mumb.sh/install.sh | bash && mumb";
  try {
    await navigator.clipboard.writeText(cmd);
    pairCopyBtn.textContent = t("copied");
    pairCopyBtn.classList.add("copied");
    window.setTimeout(() => {
      pairCopyBtn.classList.remove("copied");
      pairCopyBtn.textContent = t("copy");
    }, 1600);
  } catch {
    // ignore
  }
});

pmLogoutEl?.addEventListener("click", async () => {
  if (!pmLogoutEl) return;
  pmLogoutEl.disabled = true;
  pmLogoutEl.textContent = t("signingOut");
  try {
    await fetch(`${API_BASE_URL}/api/auth/sign-out`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
  } catch {
    // ignore
  } finally {
    pmLogoutEl.disabled = false;
    pmLogoutEl.textContent = t("signOut");
    setProfileMenuOpen(false);
    cloudState = {
      authenticated: false,
      isAdmin: false,
      user: null,
      plan: "anon",
      quota: null,
      turnstileRequired: Boolean(TURNSTILE_SITE_KEY),
      demoVerified: false,
      sessionLoaded: false,
    };
    renderAll();
    syncUnpairedStatus();
    void fetchCloudSession();
  }
});

function syncUnpairedStatus() {
  if (currentHost) return;
  if (hasWebHostPairedDevices()) {
    const device = getPrimaryWebHostDeviceName();
    if (webHostOnlineDevices.size > 0) {
      setStatus("ok", "webHostStatusOnline", { device });
    } else {
      setStatus("warn", "webHostStatusWaiting", { device });
    }
    return;
  }
  if (cloudState.authenticated && (cloudState.plan === "pro" || cloudState.plan === "comp")) {
    setStatus("ok", "cloudReadyPro");
  } else if (cloudState.authenticated) {
    setStatus("ok", "cloudReadyFree");
  } else {
    setStatus("warn", "notPaired");
  }
}

function renderIdleActivityLog() {
  if (logEl.dataset.empty === "false") return;
  if (currentHost) {
    logEl.textContent = t("waiting");
  } else if (cloudState.authenticated && (cloudState.plan === "pro" || cloudState.plan === "comp")) {
    logEl.textContent = t("readyCloudPro");
  } else if (cloudState.authenticated) {
    logEl.textContent = t("readyCloudFree");
  } else {
    logEl.textContent = t("readyCloudDemo");
  }
}

function getBlockedCloudReason(): "demo_limit" | "quota_exceeded" | null {
  if (!usesPhoneCloudStt()) return null;
  if (cloudState.quota?.unlimited || cloudState.plan === "comp") return null;
  if (!cloudState.authenticated && cloudState.quota && cloudState.quota.unit === "requests" && cloudState.quota.remaining <= 0) {
    return "demo_limit";
  }
  if (cloudState.authenticated && cloudState.quota && cloudState.quota.unit === "seconds" && cloudState.quota.remaining <= 0) {
    return "quota_exceeded";
  }
  return null;
}

function renderQuotaGate() {
  if (!quotaGateEl) return;
  const reason = getBlockedCloudReason();
  if (!reason) {
    quotaGateEl.hidden = true;
    return;
  }
  quotaGateEl.hidden = false;
  const demo = reason === "demo_limit";
  const canUpgrade = cloudState.proCheckout && cloudState.plan !== "pro";
  const title = demo ? "quotaGateDemoTitle" : "quotaGateMonthlyTitle";
  const body = demo ? "quotaGateDemoBody" : "quotaGateMonthlyBody";
  const upgradeBody = demo ? "quotaGateProDemoBody" : "quotaGateProFreeBody";
  if (quotaGateBadgeEl) quotaGateBadgeEl.textContent = t(demo ? "quotaGateDemoBadge" : "quotaGateFreeBadge");
  if (quotaGateTitleEl) quotaGateTitleEl.textContent = t(canUpgrade ? "quotaGateProTitle" : title);
  if (quotaGateBodyEl) quotaGateBodyEl.textContent = t(canUpgrade ? upgradeBody : body);
  if (quotaGateCtaEl) {
    quotaGateCtaEl.textContent = t(canUpgrade ? "quotaGateProCta" : demo ? "quotaGateDemoCta" : "account");
    quotaGateCtaEl.href = canUpgrade ? `/account?plan=pro&reason=${reason}` : "/account";
  }
  if (quotaGateLocalEl) quotaGateLocalEl.textContent = t("quotaGateLocalCta");
}

function updateTurnstileVisibility() {
  if (!turnstileSlot) return;
  const shouldShow = Boolean(
    TURNSTILE_SITE_KEY &&
      cloudState.sessionLoaded &&
      usesPhoneCloudStt() &&
      !cloudState.authenticated &&
      !cloudState.demoVerified &&
      cloudState.turnstileRequired &&
      !getBlockedCloudReason(),
  );
  turnstileSlot.hidden = !shouldShow;
  if (!shouldShow) return;
  if (turnstileWidgetId !== null) return;

  const mount = () => {
    const api = getTurnstileApi();
    if (!api || !turnstileSlot || turnstileWidgetId !== null) return;
    const savedTheme = document.documentElement.dataset.theme;
    const theme = savedTheme === "light" || savedTheme === "dark" ? savedTheme : "auto";
    turnstileWidgetId = api.render(turnstileSlot, {
      sitekey: TURNSTILE_SITE_KEY,
      theme,
      size: "flexible",
      callback: (token) => {
        turnstileToken = token;
        resolveTurnstileWaiters(token);
        if (lastInlineError === t("cloudTurnstileRequired")) {
          lastInlineError = null;
          renderPttUi();
        }
      },
      "expired-callback": () => {
        turnstileToken = "";
      },
      "error-callback": () => {
        turnstileToken = "";
        resolveTurnstileWaiters("");
      },
    });
  };

  if (getTurnstileApi()) {
    mount();
    return;
  }
  if (turnstileScriptLoading) return;
  turnstileScriptLoading = true;
  const script = document.createElement("script");
  script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  script.async = true;
  script.defer = true;
  script.onload = () => mount();
  document.head.appendChild(script);
}

function resetTurnstileWidget() {
  turnstileToken = "";
  const api = getTurnstileApi();
  if (api && turnstileWidgetId !== null) {
    try {
      api.reset(turnstileWidgetId);
    } catch {
      // ignore
    }
  }
}

let lastSessionCheckAt = 0;
let activeSessionPromise: Promise<void> | null = null;

function fetchCloudSession(): Promise<void> {
  lastSessionCheckAt = Date.now();
  const promise = (async () => {
    try {
    const res = await fetch(`${API_BASE_URL}/api/me?source=app`, { credentials: "include" });
    if (!res.ok) return;
    const data = (await res.json()) as {
      authenticated?: boolean;
      isAdmin?: boolean;
      authProvider?: "email" | "google" | "github";
      user?: { name?: string; email?: string; image?: string | null } | null;
      plan?: "anon" | "free" | "pro" | "comp";
      preferences?: {
        uiLang?: "auto" | "en" | "es";
        dictationLang?: "auto" | "en" | "es";
        defaultOutput?: "cursor" | "web";
        aiCleanup?: boolean;
        autoEnter?: boolean;
      } | null;
      quota?: CloudQuota;
      demoVerified?: boolean;
      features?: { turnstile?: boolean; proCheckout?: boolean };
    };
    if (data.authenticated && data.authProvider) {
      try {
        localStorage.setItem("mumb_last_login_method", data.authProvider);
      } catch {
        // ignore
      }
    }
    cloudState = {
      authenticated: Boolean(data.authenticated),
      isAdmin: Boolean(data.isAdmin),
      user: data.user
        ? {
            name: data.user.name ?? "",
            email: data.user.email ?? "",
            image: data.user.image ?? null,
          }
        : null,
      plan: data.plan ?? "anon",
      proCheckout: data.features?.proCheckout === true,
      quota: data.quota ?? null,
      turnstileRequired: Boolean(data.features?.turnstile && TURNSTILE_SITE_KEY),
      demoVerified: Boolean(data.demoVerified),
      sessionLoaded: true,
    };
    if (data.authenticated && data.preferences) {
      const p = data.preferences;
      if (p.dictationLang === "auto" || p.dictationLang === "es" || p.dictationLang === "en") {
        selectedLang = p.dictationLang;
      }
      if (p.defaultOutput === "cursor" || p.defaultOutput === "web") {
        selectedOutput = p.defaultOutput;
      }
      if (typeof p.aiCleanup === "boolean") cleanupEnabled = p.aiCleanup;
      if (typeof p.autoEnter === "boolean") autoEnterEnabled = p.autoEnter;
      if (p.uiLang === "en" || p.uiLang === "es") {
        setUiLang(p.uiLang);
        applyStaticText();
      }
      savePrefs(false);
      renderPrefs();
    }
    renderAccountLink();
    updateHostCard();
    syncUnpairedStatus();
    renderIdleActivityLog();
    renderTranscriptUi();
    renderQuotaGate();
    updateTurnstileVisibility();
  } catch {
    // API offline or local daemon-only usage
    cloudState.sessionLoaded = true;
    updateTurnstileVisibility();
  } finally {
    if (activeSessionPromise === promise) activeSessionPromise = null;
  }
  })();
  activeSessionPromise = promise;
  return promise;
}

// Revalidate rolling 30-day session automatically when returning to the tab after > 5 min idle.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && Date.now() - lastSessionCheckAt > 5 * 60 * 1000) {
    void fetchCloudSession();
  }
});

function isPairedConnected(): boolean {
  return Boolean(hostConnected && ws && ws.readyState === WebSocket.OPEN && sharedKey && currentHost?.paired);
}

function renderTranscriptUi() {
  const paired = isPairedConnected();
  const hasText = transcriptBox.value.trim().length > 0;
  const isPro = cloudState.plan === "pro" || cloudState.plan === "comp";
  transcriptBox.placeholder = paired
    ? t("transcriptEmpty")
    : cloudState.authenticated
      ? isPro
        ? t("transcriptEmptyPro")
        : t("transcriptEmptySignedIn")
      : t("transcriptEmptyUnpaired");
  transcriptBox.classList.toggle("empty", !hasText);

  if (transcriptBadge) {
    transcriptBadge.hidden = false;
    if (paired) {
      if (isWebClientHost()) {
        transcriptBadge.textContent = t("transcriptBadgeCloudLinked");
      } else if (isCloudDaemonHost()) {
        transcriptBadge.textContent =
          selectedOutput === "web"
            ? t("transcriptBadgeCloudWeb")
            : t("transcriptBadgeCloudCursor");
      } else {
        transcriptBadge.textContent =
          selectedOutput === "web" ? t("transcriptBadgeWeb") : t("transcriptBadgeCursor");
      }
    } else if (cloudState.plan === "pro" || cloudState.plan === "comp") {
      transcriptBadge.textContent = t("transcriptBadgePro");
    } else if (cloudState.plan === "free" && cloudState.quota) {
      const minLeft = (cloudState.quota.remaining / 60).toFixed(1);
      transcriptBadge.textContent = t("transcriptBadgeFreeQuota", { min: minLeft });
    } else if (cloudState.quota && cloudState.quota.unit === "requests") {
      transcriptBadge.textContent = t("transcriptBadgeDemoQuota", {
        remaining: cloudState.quota.remaining,
        limit: cloudState.quota.limit,
      });
    } else {
      transcriptBadge.textContent = t("transcriptBadgeCloud");
    }
  }
  if (transcriptCopyBtn) {
    transcriptCopyBtn.hidden = !hasText;
    if (!transcriptCopyBtn.classList.contains("copied")) {
      transcriptCopyBtn.textContent = t("copy");
    }
  }
  if (transcriptClearBtn) {
    transcriptClearBtn.hidden = !hasText;
    transcriptClearBtn.textContent = t("clear");
  }
  if (proOfferEl) {
    proOfferEl.hidden =
      !usesPhoneCloudStt() ||
      isPro ||
      !cloudState.proCheckout ||
      !hasText ||
      Boolean(getBlockedCloudReason());
  }
  renderQuotaGate();
}

interface LocalHistoryItem {
  id: string;
  text: string;
  createdAt: number;
  source: "local" | "cloud";
}

let localHistory: LocalHistoryItem[] = [];

function loadLocalHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return;
    localHistory = parsed
      .filter(
        (item): item is LocalHistoryItem =>
          item &&
          typeof item.id === "string" &&
          typeof item.text === "string" &&
          item.text.trim().length > 0 &&
          typeof item.createdAt === "number",
      )
      .slice(0, MAX_HISTORY_ITEMS);
  } catch {
    localHistory = [];
  }
}

function saveLocalHistory() {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(localHistory.slice(0, MAX_HISTORY_ITEMS)));
  } catch {
    // storage unavailable or full
  }
}

function addHistoryEntry(text: string, source: "local" | "cloud") {
  const clean = text.trim();
  if (!clean) return;
  const newest = localHistory[0];
  if (newest && newest.text === clean && Date.now() - newest.createdAt < 4000) {
    return;
  }
  localHistory.unshift({
    id: randomToken(6),
    text: clean,
    createdAt: Date.now(),
    source,
  });
  if (localHistory.length > MAX_HISTORY_ITEMS) {
    localHistory = localHistory.slice(0, MAX_HISTORY_ITEMS);
  }
  saveLocalHistory();
  renderLocalHistory();
}

function formatHistoryTime(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === now.toDateString()) return time;
  return `${d.toLocaleDateString([], { month: "short", day: "numeric" })} · ${time}`;
}

function renderLocalHistory() {
  if (!historySection || !historyListEl) return;
  if (localHistory.length === 0) {
    historySection.hidden = true;
    historyListEl.textContent = "";
    return;
  }
  historySection.hidden = false;
  if (historyCountEl) historyCountEl.textContent = String(localHistory.length);

  historyListEl.textContent = "";
  const frag = document.createDocumentFragment();
  for (const item of localHistory) {
    const li = document.createElement("li");
    li.className = "history-item";
    li.dataset.historyId = item.id;

    const bodyBtn = document.createElement("button");
    bodyBtn.type = "button";
    bodyBtn.className = "history-body";
    bodyBtn.dataset.historyLoad = item.id;

    const textSpan = document.createElement("span");
    textSpan.className = "history-text";
    textSpan.textContent = item.text;

    const metaSpan = document.createElement("span");
    metaSpan.className = "history-meta tabular";
    const srcLabel = item.source === "local" ? t("historySourceLocal") : t("historySourceCloud");
    metaSpan.textContent = `${formatHistoryTime(item.createdAt)} · ${srcLabel}`;

    bodyBtn.append(textSpan, metaSpan);

    const actions = document.createElement("div");
    actions.className = "history-actions";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "history-btn";
    copyBtn.dataset.historyCopy = item.id;
    copyBtn.textContent = t("copy");

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "history-btn del";
    delBtn.dataset.historyDelete = item.id;
    delBtn.setAttribute("aria-label", t("historyDelete"));
    delBtn.textContent = "×";

    actions.append(copyBtn, delBtn);
    li.append(bodyBtn, actions);
    frag.append(li);
  }
  historyListEl.append(frag);
}

historyListEl?.addEventListener("click", async (e) => {
  const target = e.target as HTMLElement;
  const copyBtn = target.closest<HTMLButtonElement>("[data-history-copy]");
  if (copyBtn) {
    const entry = localHistory.find((h) => h.id === copyBtn.dataset.historyCopy);
    if (!entry) return;
    try {
      await navigator.clipboard.writeText(entry.text);
      copyBtn.textContent = t("copied");
      copyBtn.classList.add("copied");
      window.setTimeout(() => {
        copyBtn.classList.remove("copied");
        copyBtn.textContent = t("copy");
      }, 1500);
    } catch {
      transcriptBox.value = entry.text;
      renderRawTranscript();
      renderTranscriptUi();
      transcriptBox.focus();
      transcriptBox.select();
    }
    return;
  }

  const delBtn = target.closest<HTMLButtonElement>("[data-history-delete]");
  if (delBtn) {
    localHistory = localHistory.filter((h) => h.id !== delBtn.dataset.historyDelete);
    saveLocalHistory();
    renderLocalHistory();
    return;
  }

  const loadBtn = target.closest<HTMLButtonElement>("[data-history-load]");
  if (loadBtn) {
    const entry = localHistory.find((h) => h.id === loadBtn.dataset.historyLoad);
    if (!entry) return;
    transcriptBox.value = entry.text;
    renderRawTranscript();
    renderTranscriptUi();
    transcriptBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
    transcriptBox.focus();
  }
});

historyClearBtn?.addEventListener("click", () => {
  localHistory = [];
  saveLocalHistory();
  renderLocalHistory();
});

function renderRawTranscript(raw?: string) {
  if (!transcriptRawEl) return;
  const text = raw?.trim();
  transcriptRawEl.hidden = !text;
  transcriptRawEl.textContent = text ? `${t("raw")}: ${text}` : "";
}

function appendOrSetTranscript(
  text: string,
  raw?: string,
  forceAppend = false,
  source: "local" | "cloud" = "local",
) {
  const clean = text.trim();
  if (!clean) return;
  addHistoryEntry(clean, source);

  if ((forceAppend || selectedOutput === "web") && transcriptBox.value.trim()) {
    transcriptBox.value = `${transcriptBox.value.trimEnd()}\n${clean}`;
  } else {
    transcriptBox.value = clean;
  }

  renderRawTranscript(raw?.trim() !== clean ? raw : undefined);
  renderTranscriptUi();
  transcriptBox.classList.remove("fresh");
  void transcriptBox.offsetWidth;
  transcriptBox.classList.add("fresh");
  window.setTimeout(() => transcriptBox.classList.remove("fresh"), 900);
  if (!isPairedConnected()) {
    transcriptBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

const isDesktopPointer = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;

function renderPttUi() {
  const recording = isRecording;
  const locked = recording && recordMode === "locked";
  const desktop = isDesktopPointer();
  const busy = isTranscribingCloud || isTranscribingRemote || Boolean(webHostTranscribingDevice);

  pttBtn.classList.toggle("recording", recording);
  pttBtn.classList.toggle("locked", locked);
  pttBtn.classList.toggle("busy", busy);
  pttArea?.classList.toggle("is-recording", recording);
  pttArea?.classList.toggle("is-locked", locked);
  pttBtn.setAttribute("aria-pressed", String(recording));

  if (locked) {
    pttBtn.setAttribute("aria-label", t("stop"));
    pttLabel.textContent = t("recording");
    if (pttHint) pttHint.textContent = desktop ? t("pressStopToSend") : t("tapStopToSend");
  } else if (recording) {
    pttBtn.setAttribute("aria-label", t("releaseToSend"));
    pttLabel.textContent = t("recording");
    if (pttHint) pttHint.textContent = t("releaseToSend");
  } else if (busy) {
    const label = webHostTranscribingDevice
      ? t("webHostTranscribing", { device: webHostTranscribingDevice })
      : t("transcribing");
    pttBtn.setAttribute("aria-label", label);
    pttLabel.textContent = label;
    if (pttHint) pttHint.textContent = "";
  } else {
    pttBtn.setAttribute("aria-label", t("holdToWhisper"));
    pttLabel.textContent = t("holdToWhisper");
    if (pttHint) {
      const showingError = Boolean(lastInlineError);
      pttHint.classList.toggle("is-error", showingError);
      pttHint.textContent = lastInlineError
        ? lastInlineError
        : desktop
          ? t("desktopHint")
          : t("doubleTapHint");
    }
  }
  if ((locked || recording || busy) && pttHint) {
    pttHint.classList.remove("is-error");
  }

  if (pttTimer) {
    pttTimer.hidden = !recording;
    if (!recording) pttTimer.textContent = "0:00";
  }
  if (pttControls) {
    pttControls.hidden = !locked;
  }
}

function renderAll() {
  applyStaticText();
  renderPrefs();
  renderStatus();
  renderAccountLink();
  updateHostCard();
  renderWebPairStatus();
  renderPttUi();
  renderTranscriptUi();
  renderLocalHistory();
  updateTurnstileVisibility();
  renderIdleActivityLog();
}

document.querySelectorAll<HTMLButtonElement>("[data-ui-lang]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const nextLang = btn.dataset.uiLang as UiLang;
    setUiLang(nextLang);
    renderAll();
    if (cloudState.authenticated) {
      fetch(`${API_BASE_URL}/api/preferences`, {
        method: "PATCH",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ uiLang: nextLang }),
      }).catch(() => {});
    }
  });
});

function isWebClientHost(host: StoredHost | null = currentHost): boolean {
  return host?.hostKind === "web";
}

function isCloudDaemonHost(host: StoredHost | null = currentHost): boolean {
  return Boolean(host && host.hostKind !== "web" && host.sttMode === "cloud");
}

function usesPhoneCloudStt(): boolean {
  return !isPairedConnected() || isCloudDaemonHost();
}

function syncModeAttribute() {
  if (!appRootEl) return;
  appRootEl.dataset.mode = isPairedConnected() || Boolean(currentHost) ? "paired" : "demo";
  appRootEl.dataset.hostKind = isWebClientHost() ? "web" : "daemon";
}

function setControlsEnabled(enabled: boolean) {
  hostConnected = enabled;
  syncModeAttribute();
  // Voice circle always works: paired uses E2EE transport to host; unpaired uses api.mumb.sh Cloud AI directly.
  pttBtn.disabled = false;
  sendPasteBtn.disabled = !enabled;
  sendEnterBtn.disabled = !enabled;
  renderPttUi();
  renderTranscriptUi();
  updateTurnstileVisibility();
}

function detectDeviceName(): string {
  const ua = navigator.userAgent;
  return /iPhone/.test(ua)
    ? "iPhone"
    : /iPad/.test(ua)
      ? "iPad"
      : /Android/.test(ua)
        ? "Android"
        : /Macintosh|Mac OS/.test(ua)
          ? "Mac Browser"
          : /Windows/.test(ua)
            ? "Windows Browser"
            : "Browser";
}

async function getOrCreateIdentity(storage: Storage = localStorage): Promise<StoredIdentity> {
  try {
    const raw = storage.getItem(IDENTITY_KEY);
    if (raw) return JSON.parse(raw) as StoredIdentity;
  } catch {
    // ignore storage errors
  }
  const next: StoredIdentity = {
    deviceId: `dev_${randomToken(8)}`,
    deviceName: detectDeviceName(),
    keyPair: await generateIdentityKeyPair(),
  };
  try {
    storage.setItem(IDENTITY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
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
let hostStorage: Storage = localStorage;
let pendingPairToken: string | null = null;
const cloudPastedMsgIds = new Set<string>();

// --- Cloud Browser Host (receives E2EE whispers from paired phone via relay) ---
let webHost: StoredWebHost | null = null;
let webHostWs: WebSocket | null = null;
let webHostReconnectTimer: number | null = null;
const webHostSharedKeys = new Map<string, CryptoKey>();
const webHostOnlineDevices = new Set<string>();
let webHostActivePair: { token: string; expiresAt: number; url: string } | null = null;
const webHostAudioAssembler = new AudioChunkAssembler();
let webHostRelayState: "idle" | "connecting" | "connected" | "error" = "idle";
let webHostTranscribingDevice: string | null = null;

function loadStoredWebHost(): StoredWebHost | null {
  try {
    const raw = localStorage.getItem(WEB_HOST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredWebHost;
    if (!parsed?.hostId || !parsed?.keyPair) return null;
    if (!parsed.pairedDevices || typeof parsed.pairedDevices !== "object") {
      parsed.pairedDevices = {};
    }
    return parsed;
  } catch {
    return null;
  }
}

function saveStoredWebHost(host: StoredWebHost) {
  try {
    localStorage.setItem(WEB_HOST_KEY, JSON.stringify(host));
  } catch {
    // ignore
  }
}

async function getOrCreateWebHost(): Promise<StoredWebHost> {
  if (webHost) return webHost;
  const existing = loadStoredWebHost();
  if (existing) {
    webHost = existing;
    return webHost;
  }
  webHost = {
    hostId: `web_${randomToken(8)}`,
    hostName: detectDeviceName(),
    keyPair: await generateIdentityKeyPair(),
    pairedDevices: {},
    active: false,
  };
  saveStoredWebHost(webHost);
  return webHost;
}

function hasWebHostPairedDevices(): boolean {
  return Boolean(webHost && webHost.active && Object.keys(webHost.pairedDevices).length > 0);
}

function getPrimaryWebHostDeviceName(): string {
  if (!webHost) return "Phone";
  for (const id of webHostOnlineDevices) {
    const dev = webHost.pairedDevices[id];
    if (dev) return dev.deviceName;
  }
  const all = Object.values(webHost.pairedDevices);
  all.sort((a, b) => (b.pairedAt || "").localeCompare(a.pairedAt || ""));
  return all[0]?.deviceName || "Phone";
}

function renderWebPairStatus() {
  if (!webPairStatusEl) return;
  if (webHostRelayState === "error") {
    webPairStatusEl.textContent = t("pairWebRelayError");
  } else if (webHostRelayState === "connected") {
    webPairStatusEl.textContent = t("pairWebWaiting");
  } else if (webHostRelayState === "connecting") {
    webPairStatusEl.textContent = t("pairWebConnecting");
  } else {
    webPairStatusEl.textContent = "";
  }
}

async function ensureWebPairSession(): Promise<void> {
  if (!window.crypto?.subtle) return;
  if (webHostActivePair && Date.now() < webHostActivePair.expiresAt - 30_000) {
    if (webPairQrEl && webPairQrEl.childElementCount === 0) {
      renderQrSvg(webPairQrEl, webHostActivePair.url);
    }
    if (webPairUrlInput) webPairUrlInput.value = webHostActivePair.url;
    if (webPairOpenLink) webPairOpenLink.href = webHostActivePair.url;
    connectWebHostRelay();
    renderWebPairStatus();
    return;
  }
  await createWebHostPairingSession();
}

async function createWebHostPairingSession(ttlMs = 10 * 60 * 1000): Promise<void> {
  if (!window.crypto?.subtle) return;
  const host = await getOrCreateWebHost();
  const token = randomToken(16);
  const pub = host.keyPair.publicKeyJwk;
  const compactPubKey: JsonWebKey = {
    kty: pub.kty,
    crv: pub.crv,
    x: pub.x,
    y: pub.y,
  };
  const qrData: QrPairingData = {
    v: 1,
    hostId: host.hostId,
    hostName: host.hostName,
    hostPubKey: compactPubKey,
    pairToken: token,
    lanUrl: "",
    relayUrl: RELAY_BASE_URL,
    hostKind: "web",
  };
  const encoded = toBase64Url(new TextEncoder().encode(JSON.stringify(qrData)));
  const baseUrl = `${location.origin}${location.pathname}`;
  const url = `${baseUrl}#pair=${encoded}`;
  webHostActivePair = { token, expiresAt: Date.now() + ttlMs, url };

  if (webPairQrEl) renderQrSvg(webPairQrEl, url);
  if (webPairUrlInput) webPairUrlInput.value = url;
  if (webPairOpenLink) webPairOpenLink.href = url;

  connectWebHostRelay();
  renderWebPairStatus();
}

async function initWebHostKeys(): Promise<void> {
  if (!webHost) return;
  for (const dev of Object.values(webHost.pairedDevices)) {
    if (webHostSharedKeys.has(dev.deviceId)) continue;
    const key = await deriveSharedAesKey(webHost.keyPair.privateKeyJwk, dev.publicKeyJwk);
    webHostSharedKeys.set(dev.deviceId, key);
  }
}

function disconnectWebHost(clearDevices: boolean) {
  if (webHostReconnectTimer !== null) {
    window.clearTimeout(webHostReconnectTimer);
    webHostReconnectTimer = null;
  }
  const existing = webHostWs;
  webHostWs = null;
  if (existing) {
    try {
      existing.close();
    } catch {
      // ignore
    }
  }
  webHostRelayState = "idle";
  webHostOnlineDevices.clear();
  webHostActivePair = null;
  webHostTranscribingDevice = null;

  if (clearDevices && webHost) {
    webHost.pairedDevices = {};
    webHost.active = false;
    webHostSharedKeys.clear();
    saveStoredWebHost(webHost);
    log(t("logWebHostUnpaired"));
  }

  renderWebPairStatus();
  updateHostCard();
  syncUnpairedStatus();
  renderPttUi();
  renderTranscriptUi();
}

function connectWebHostRelay() {
  if (!webHost || !RELAY_BASE_URL) return;
  if (
    webHostWs &&
    (webHostWs.readyState === WebSocket.OPEN || webHostWs.readyState === WebSocket.CONNECTING)
  ) {
    return;
  }
  if (webHostReconnectTimer !== null) {
    window.clearTimeout(webHostReconnectTimer);
    webHostReconnectTimer = null;
  }

  const wsUrl = new URL(RELAY_BASE_URL);
  wsUrl.searchParams.set("hostId", webHost.hostId);
  wsUrl.searchParams.set("role", "host");

  webHostRelayState = "connecting";
  renderWebPairStatus();

  const socket = new WebSocket(wsUrl.toString());
  webHostWs = socket;

  socket.addEventListener("open", () => {
    if (webHostWs !== socket || !webHost) return;
    webHostRelayState = "connected";
    renderWebPairStatus();
    socket.send(
      JSON.stringify({
        type: "host_hello",
        hostId: webHost.hostId,
      } satisfies WireMessage),
    );
    syncUnpairedStatus();
  });

  socket.addEventListener("message", async (ev) => {
    if (!webHost) return;
    let msg: WireMessage;
    try {
      msg = JSON.parse(String(ev.data));
    } catch {
      return;
    }

    if (msg.type === "client_status") {
      if (webHost.pairedDevices[msg.deviceId]) {
        if (msg.online) {
          webHostOnlineDevices.add(msg.deviceId);
        } else {
          webHostOnlineDevices.delete(msg.deviceId);
        }
        updateHostCard();
        syncUnpairedStatus();
      }
      return;
    }

    if (msg.type === "pair_request") {
      if (msg.hostId !== webHost.hostId) {
        socket.send(
          JSON.stringify({
            type: "pair_ack",
            hostId: webHost.hostId,
            deviceId: msg.deviceId,
            ok: false,
            error: "Wrong hostId",
          } satisfies WireMessage),
        );
        return;
      }

      const valid =
        webHostActivePair &&
        webHostActivePair.token === msg.pairToken &&
        Date.now() < webHostActivePair.expiresAt;

      if (!valid) {
        socket.send(
          JSON.stringify({
            type: "pair_ack",
            hostId: webHost.hostId,
            deviceId: msg.deviceId,
            ok: false,
            error: "Pairing token invalid or expired. Generate a fresh QR in your browser.",
          } satisfies WireMessage),
        );
        return;
      }

      const derived = await deriveSharedAesKey(webHost.keyPair.privateKeyJwk, msg.devicePubKey);
      webHostSharedKeys.set(msg.deviceId, derived);
      webHost.pairedDevices[msg.deviceId] = {
        deviceId: msg.deviceId,
        deviceName: msg.deviceName,
        publicKeyJwk: msg.devicePubKey,
        pairedAt: new Date().toISOString(),
      };
      webHost.active = true;
      saveStoredWebHost(webHost);
      webHostOnlineDevices.add(msg.deviceId);
      webHostActivePair = null;

      socket.send(
        JSON.stringify({
          type: "pair_ack",
          hostId: webHost.hostId,
          deviceId: msg.deviceId,
          ok: true,
        } satisfies WireMessage),
      );

      log(t("logWebHostPaired", { device: msg.deviceName }));
      if (pairPanelEl) pairPanelEl.hidden = true;
      updateHostCard();
      syncUnpairedStatus();
      renderTranscriptUi();
      return;
    }

    if (msg.type === "encrypted" && msg.from === "client") {
      const devKey = webHostSharedKeys.get(msg.deviceId);
      const devInfo = webHost.pairedDevices[msg.deviceId];
      if (!devKey || !devInfo) return;

      if (!webHostOnlineDevices.has(msg.deviceId)) {
        webHostOnlineDevices.add(msg.deviceId);
        updateHostCard();
        syncUnpairedStatus();
      }

      let inner: ClientToHostMessage;
      try {
        inner = await decryptJson<ClientToHostMessage>(devKey, msg.payload);
      } catch {
        return;
      }

      const sendHostEncrypted = async (reply: HostToClientMessage) => {
        if (!webHost || socket.readyState !== WebSocket.OPEN) return;
        const payload = await encryptJson(devKey, reply);
        socket.send(
          JSON.stringify({
            type: "encrypted",
            hostId: webHost.hostId,
            deviceId: msg.deviceId,
            from: "host",
            payload,
          } satisfies WireMessage),
        );
      };

      if (inner.kind === "ping") {
        await sendHostEncrypted({ kind: "pong", ts: inner.ts, hostName: webHost.hostName });
        return;
      }

      if (inner.kind === "text") {
        const clean = inner.text.trim();
        if (clean) {
          appendOrSetTranscript(clean, undefined, true, "cloud");
          log(t("logWebHostText", { device: devInfo.deviceName }));
        }
        await sendHostEncrypted({
          kind: "ack",
          id: inner.id,
          status: "ok",
          transcript: clean,
          latencyMs: 0,
          detail: "Received",
        });
        return;
      }

      if (inner.kind === "audio" || inner.kind === "audio_chunk") {
        const assembled = webHostAudioAssembler.ingest(msg.deviceId, inner);
        if (!assembled) return;

        const alignedLen = assembled.pcmBytes.byteLength - (assembled.pcmBytes.byteLength % 2);
        const copy = new Uint8Array(alignedLen);
        copy.set(assembled.pcmBytes.subarray(0, alignedLen));
        const pcm16 = new Int16Array(copy.buffer);
        const durationSec = (pcm16.length / assembled.sampleRate).toFixed(1);

        webHostTranscribingDevice = devInfo.deviceName;
        renderPttUi();
        log(t("logWebHostAudio", { s: durationSec, device: devInfo.deviceName }));

        const result = await runCloudTranscription(pcm16, assembled.sampleRate, {
          language: assembled.language ?? selectedLang,
          cleanup: assembled.cleanup ?? cleanupEnabled,
        });

        webHostTranscribingDevice = null;
        renderPttUi();

        if (result.ok) {
          appendOrSetTranscript(result.text, result.rawTranscript, true, "cloud");
          await sendHostEncrypted({
            kind: "ack",
            id: assembled.id,
            status: "ok",
            transcript: result.text,
            rawTranscript: result.rawTranscript,
            latencyMs: result.latencyMs,
            detail: "OK",
          });
        } else {
          await sendHostEncrypted({
            kind: "ack",
            id: assembled.id,
            status: "error",
            latencyMs: result.latencyMs,
            detail: result.error,
          });
        }
      }
    }
  });

  socket.addEventListener("error", () => {
    if (webHostWs !== socket) return;
    webHostRelayState = "error";
    renderWebPairStatus();
  });

  socket.addEventListener("close", () => {
    if (webHostWs !== socket) return;
    webHostWs = null;
    webHostOnlineDevices.clear();
    const shouldReconnect = Boolean(
      hasWebHostPairedDevices() ||
        (pairPanelEl && !pairPanelEl.hidden && selectedPairTab === "web"),
    );
    webHostRelayState = shouldReconnect ? "error" : "idle";
    renderWebPairStatus();
    updateHostCard();
    syncUnpairedStatus();
    if (shouldReconnect) {
      webHostReconnectTimer = window.setTimeout(() => {
        webHostReconnectTimer = null;
        connectWebHostRelay();
      }, 2500);
    }
  });
}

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
  syncModeAttribute();
  if (!currentHost) {
    if (hasWebHostPairedDevices() && webHost) {
      const devices = Object.values(webHost.pairedDevices);
      const primary = getPrimaryWebHostDeviceName();
      const online = webHostOnlineDevices.size > 0;
      if (hostSectionEl) hostSectionEl.hidden = false;
      hostNameEl.textContent =
        devices.length === 1
          ? t("webHostTitle", { device: primary })
          : t("webHostTitleMulti", { count: devices.length });
      hostSubEl.textContent = online ? t("webHostSubOnline") : t("webHostSubOffline");
      unpairBtn.hidden = false;
      unpairBtn.style.display = "";
      if (pairOpenBtn) {
        pairOpenBtn.hidden = false;
        pairOpenBtn.textContent = t("pairQrBtn");
      }
      if (pmPairEl) pmPairEl.hidden = false;
      return;
    }

    const isPro = cloudState.plan === "pro" || cloudState.plan === "comp";
    if (hostSectionEl) {
      hostSectionEl.hidden = false;
    }
    if (cloudState.authenticated && isPro) {
      hostNameEl.textContent = t("proCloudTitle");
      hostSubEl.textContent = t("proCloudHint");
    } else if (cloudState.authenticated) {
      hostNameEl.textContent = t("freeCloudTitle");
      hostSubEl.textContent = t("freeCloudHint");
    } else {
      hostNameEl.textContent = t("pairTitle");
      hostSubEl.textContent = t("notPairedHint");
    }
    unpairBtn.hidden = true;
    unpairBtn.style.display = "none";
    if (pairOpenBtn) {
      pairOpenBtn.hidden = false;
      pairOpenBtn.textContent = t("pairBtn");
    }
    if (pmPairEl) pmPairEl.hidden = false;
    return;
  }
  if (hostSectionEl) hostSectionEl.hidden = false;
  if (pairPanelEl) pairPanelEl.hidden = true;
  if (pmPairEl) pmPairEl.hidden = true;
  hostNameEl.textContent = currentHost.hostName;
  hostSubEl.textContent = currentHost.paired
    ? isWebClientHost()
      ? t("pairedWebSub", { id: currentHost.hostId })
      : isCloudDaemonHost()
        ? t("pairedCloudDaemonSub", { id: currentHost.hostId })
        : t("pairedSub", { id: currentHost.hostId })
    : t("pairing");
  sendPasteBtn.textContent = isWebClientHost() ? t("sendTypedBtn") : t("paste");
  textInput.placeholder = isWebClientHost() ? t("typePlaceholderWeb") : t("typePlaceholder");
  unpairBtn.hidden = false;
  unpairBtn.style.display = "";
  if (pairOpenBtn) pairOpenBtn.hidden = true;
}

function connectSocket(useRelay = false) {
  if (!currentHost) return;
  // When opened from a hosted HTTPS origin (e.g. Cloudflare Pages) or paired to a Cloud Web Host,
  // use the HTTPS Relay directly so self-signed LAN certs don't block the WebSocket handshake.
  const isHostedOrigin =
    location.hostname !== "localhost" &&
    !/^\d+\.\d+\.\d+\.\d+$/.test(location.hostname);
  const shouldUseRelay = Boolean(
    currentHost.relayUrl && (!currentHost.lanUrl || useRelay || isHostedOrigin),
  );

  let url = shouldUseRelay ? currentHost.relayUrl! : currentHost.lanUrl;
  if (shouldUseRelay) {
    const u = new URL(url);
    u.searchParams.set("hostId", currentHost.hostId);
    u.searchParams.set("role", "client");
    u.searchParams.set("deviceId", identity.deviceId);
    url = u.toString();
  }
  const modeLabel = isWebClientHost() ? "Cloud" : shouldUseRelay ? "Relay" : "LAN";
  setStatus("warn", "connecting", { mode: modeLabel });
  setControlsEnabled(false);

  const socket = new WebSocket(url);
  ws = socket;

  let opened = false;
  let pairRequestSent = false;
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
      pairRequestSent = true;
      log(t("logSendingPair", { host: currentHost!.hostName }));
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
      setStatus("ok", "connectedVia", { mode: modeLabel });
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
        pairRequestSent = false;
        currentHost.paired = true;
        try {
          hostStorage.setItem(HOST_KEY, JSON.stringify(currentHost));
        } catch {
          // ignore
        }
        updateHostCard();
        setStatus("ok", "connectedVia", { mode: modeLabel });
        setControlsEnabled(true);
        log(t("logPaired", { host: currentHost.hostName }));
        void sendEncrypted({ kind: "ping", ts: Date.now() });
      } else if (msg.error === "Host offline") {
        pairRequestSent = false;
        setStatus("warn", isWebClientHost() ? "browserOffline" : "hostOffline");
      } else if (!currentHost?.paired) {
        pairRequestSent = false;
        setStatus("err", "pairRejected");
        log(t("logPairError", { error: msg.error ?? t("unknown") }));
      }
      return;
    }

    if (msg.type === "peer_status") {
      if (!msg.hostOnline) {
        clearRemoteTranscribeState();
        setStatus("warn", isWebClientHost() ? "browserOffline" : "hostOffline");
        setControlsEnabled(false);
      } else if (pendingPairToken && !pairRequestSent && currentHost && !currentHost.paired) {
        pairRequestSent = true;
        socket.send(
          JSON.stringify({
            type: "pair_request",
            hostId: currentHost.hostId,
            deviceId: identity.deviceId,
            deviceName: identity.deviceName,
            devicePubKey: identity.keyPair.publicKeyJwk,
            pairToken: pendingPairToken,
          } satisfies WireMessage),
        );
      } else if (currentHost?.paired) {
        setStatus("ok", "connectedVia", { mode: modeLabel });
        setControlsEnabled(true);
        void sendEncrypted({ kind: "ping", ts: Date.now() });
      }
      return;
    }

    if (msg.type === "encrypted" && msg.from === "host" && sharedKey) {
      try {
        const inner = await decryptJson<HostToClientMessage>(sharedKey, msg.payload);
        if (inner.kind === "pong") {
          const rtt = Date.now() - inner.ts;
          if (inner.sttMode && currentHost && currentHost.sttMode !== inner.sttMode) {
            currentHost.sttMode = inner.sttMode;
            try {
              hostStorage.setItem(HOST_KEY, JSON.stringify(currentHost));
            } catch {
              // ignore
            }
            updateHostCard();
            renderTranscriptUi();
            updateTurnstileVisibility();
          }
          setStatus("ok", "connectedVia", { mode: modeLabel }, ` · ${rtt} ms`);
          log(t("logConnected", { host: inner.hostName, ms: rtt }));
        } else if (inner.kind === "ack") {
          clearRemoteTranscribeState();
          const wasCloudPaste = cloudPastedMsgIds.delete(inner.id);
          if (inner.status === "error" && inner.detail) {
            lastInlineError = inner.detail;
            renderPttUi();
          }
          if (inner.transcript && !wasCloudPaste) {
            appendOrSetTranscript(
              inner.transcript,
              inner.rawTranscript,
              isWebClientHost(),
              isWebClientHost() ? "cloud" : "local",
            );
          }
          log(`${inner.status === "ok" ? "OK" : "!"}  ${inner.detail ?? "OK"} (${inner.latencyMs ?? 0} ms)`);
        }
      } catch {
        log(t("logDecryptFail"));
      }
    }
  });

  socket.addEventListener("close", () => {
    if (ws !== socket) return;
    clearRemoteTranscribeState();
    if (!currentHost) return;
    setStatus("err", "disconnected");
    setControlsEnabled(false);
    setTimeout(() => {
      if (currentHost && ws === socket) connectSocket(useRelay);
    }, 2500);
  });
}

// --- Unified Raw Mic Capture (Paired: local E2EE Whisper / Cloud Web Host | Unpaired: Cloudflare Workers AI) ---
type RecordMode = "none" | "hold" | "locked";

const DOUBLE_TAP_WINDOW_MS = 380;
const HOLD_THRESHOLD_MS = 260;

let audioCtx: AudioContext | null = null;
let mediaStream: MediaStream | null = null;
let processor: ScriptProcessorNode | null = null;
let silentGain: GainNode | null = null;
let pcmChunks: Float32Array[] = [];
let isRecording = false;
let isTranscribingCloud = false;
let isTranscribingRemote = false;
let remoteTranscribeTimer: number | null = null;
let lastInlineError: string | null = null;

function setRemoteTranscribing() {
  isTranscribingRemote = true;
  if (remoteTranscribeTimer !== null) window.clearTimeout(remoteTranscribeTimer);
  remoteTranscribeTimer = window.setTimeout(() => {
    remoteTranscribeTimer = null;
    if (isTranscribingRemote) {
      isTranscribingRemote = false;
      renderPttUi();
    }
  }, 60_000);
  renderPttUi();
}

function clearRemoteTranscribeState() {
  if (remoteTranscribeTimer !== null) {
    window.clearTimeout(remoteTranscribeTimer);
    remoteTranscribeTimer = null;
  }
  if (isTranscribingRemote) {
    isTranscribingRemote = false;
    renderPttUi();
  }
}
let recordMode: RecordMode = "none";
let recordingUsingDaemon = false;
let recordSampleRate = 48000;
let recordStartedAt = 0;
let timerInterval: number | null = null;
let sessionSeq = 0;
let pointerDownAt = 0;
let lastTapReleaseAt = 0;
let activePointerId: number | null = null;
let pendingShortTapTimer: number | null = null;

function encodeWav16(pcmBytes: Uint8Array, sampleRate: number): Blob {
  const wav = encodeWav16Bytes(pcmBytes, sampleRate);
  return new Blob([wav], { type: "audio/wav" });
}

function updateAudioVisuals(normLevel: number) {
  const clamped = Math.max(0, Math.min(1, normLevel));
  if (pttStage) {
    pttStage.style.setProperty("--level", clamped.toFixed(3));
    const tNow = performance.now() / 160;
    const weights = [0.65, 0.92, 1.0, 0.88, 0.6];
    for (let i = 0; i < 5; i++) {
      const wave = 0.75 + 0.25 * Math.sin(tNow + i * 1.15);
      const bar = Math.max(0.18, Math.min(1, 0.18 + clamped * weights[i]! * wave * 0.95));
      pttStage.style.setProperty(`--b${i + 1}`, bar.toFixed(3));
    }
  }
  if (meterFill) {
    meterFill.style.width = `${Math.round(clamped * 100)}%`;
  }
}

function resetAudioVisuals() {
  if (pttStage) {
    pttStage.style.setProperty("--level", "0");
    for (let i = 1; i <= 5; i++) pttStage.style.setProperty(`--b${i}`, "0.22");
  }
  if (meterFill) meterFill.style.width = "0%";
}

function startRecordingTimer() {
  stopRecordingTimer();
  recordStartedAt = performance.now();
  if (pttTimer) pttTimer.textContent = "0:00";
  timerInterval = window.setInterval(() => {
    if (pttTimer && isRecording) {
      pttTimer.textContent = formatElapsed(performance.now() - recordStartedAt);
    }
  }, 200);
}

function stopRecordingTimer() {
  if (timerInterval !== null) {
    window.clearInterval(timerInterval);
    timerInterval = null;
  }
}

async function cleanupAudioResources() {
  stopRecordingTimer();
  resetAudioVisuals();

  processor?.disconnect();
  silentGain?.disconnect();
  mediaStream?.getTracks().forEach((tr) => tr.stop());
  const ctx = audioCtx;
  processor = null;
  silentGain = null;
  mediaStream = null;
  audioCtx = null;
  if (ctx) {
    try {
      await ctx.close();
    } catch {
      // ignore
    }
  }
}

async function startRecording(mode: "hold" | "locked") {
  if (isRecording) {
    if (mode === "locked" && recordMode !== "locked") {
      recordMode = "locked";
      renderPttUi();
    }
    return;
  }

  const blockedReason = getBlockedCloudReason();
  if (blockedReason) {
    lastInlineError = blockedReason === "demo_limit" ? t("cloudDemoLimit") : t("cloudQuotaExceeded");
    renderQuotaGate();
    renderPttUi();
    if (quotaGateEl) {
      quotaGateEl.classList.remove("pulse");
      void quotaGateEl.offsetWidth;
      quotaGateEl.classList.add("pulse");
      quotaGateEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    return;
  }

  const seq = ++sessionSeq;
  lastInlineError = null;
  recordingUsingDaemon = isPairedConnected();
  recordMode = mode;
  isRecording = true;
  pcmChunks = [];
  renderPttUi();
  startRecordingTimer();

  try {
    // Create and resume AudioContext synchronously inside the user gesture BEFORE awaiting
    // getUserMedia so iOS Safari does not leave the context suspended and emit silence.
    const AudioContextCtor =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new AudioContextCtor();
    if (audioCtx.state === "suspended") {
      void audioCtx.resume().catch(() => {});
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: 1,
      },
    });
    if (seq !== sessionSeq || !isRecording || !audioCtx) {
      stream.getTracks().forEach((tr) => tr.stop());
      return;
    }
    mediaStream = stream;
    if (audioCtx.state === "suspended") {
      await audioCtx.resume().catch(() => {});
    }
    recordSampleRate = audioCtx.sampleRate;
    const source = audioCtx.createMediaStreamSource(mediaStream);
    processor = audioCtx.createScriptProcessor(4096, 1, 1);
    silentGain = audioCtx.createGain();
    silentGain.gain.value = 0;

    processor.onaudioprocess = (e) => {
      if (!isRecording || seq !== sessionSeq) return;
      const input = e.inputBuffer.getChannelData(0);
      pcmChunks.push(new Float32Array(input));
      let sum = 0;
      for (let i = 0; i < input.length; i++) sum += input[i]! * input[i]!;
      const db = 20 * Math.log10(Math.sqrt(sum / input.length) + 1e-12);
      const norm = Math.max(0, Math.min(1, (db + 62) / 48));
      updateAudioVisuals(norm);
    };

    source.connect(processor);
    processor.connect(silentGain);
    silentGain.connect(audioCtx.destination);
  } catch (err) {
    if (seq !== sessionSeq) return;
    lastInlineError = t("logMicError", { error: (err as Error).message });
    log(lastInlineError);
    await abortRecording(true);
  }
}

async function abortRecording(silent: boolean) {
  sessionSeq++;
  const wasRecording = isRecording;
  isRecording = false;
  recordMode = "none";
  await cleanupAudioResources();
  pcmChunks = [];
  renderPttUi();
  if (wasRecording && !silent) {
    log(t("logRecordingCancelled"));
  }
}

type CloudTranscribeResult =
  | { ok: true; text: string; rawTranscript?: string; latencyMs: number }
  | { ok: false; error: string; latencyMs: number };

async function runCloudTranscription(
  pcm16: Int16Array,
  sampleRate: number,
  opts?: { language?: "auto" | "es" | "en"; cleanup?: boolean },
): Promise<CloudTranscribeResult> {
  const startedAt = performance.now();
  // Detect completely silent mic capture (e.g. muted OS route or suspended audio track) before uploading.
  let maxAbs = 0;
  for (let i = 0; i < pcm16.length; i++) {
    const a = Math.abs(pcm16[i]!);
    if (a > maxAbs) maxAbs = a;
  }
  if (maxAbs < 8) {
    const err = t("cloudSilentMic");
    lastInlineError = err;
    log(err);
    renderPttUi();
    return { ok: false, error: err, latencyMs: Math.round(performance.now() - startedAt) };
  }

  if (!cloudState.sessionLoaded && activeSessionPromise) {
    await activeSessionPromise.catch(() => {});
  }

  const needsTurnstile = !cloudState.authenticated && !cloudState.demoVerified && cloudState.turnstileRequired;
  if (needsTurnstile && !turnstileToken) {
    cloudState.sessionLoaded = true;
    updateTurnstileVisibility();
    isTranscribingCloud = true;
    renderPttUi();
    const awaited = await waitForTurnstileToken(3000);
    isTranscribingCloud = false;
    if (!awaited) {
      const err = t("cloudTurnstileRequired");
      lastInlineError = err;
      log(err);
      renderPttUi();
      turnstileSlot?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return { ok: false, error: err, latencyMs: Math.round(performance.now() - startedAt) };
    }
  }

  const langChoice = opts?.language ?? selectedLang;
  const cleanupChoice = opts?.cleanup ?? cleanupEnabled;
  const durationSec = (pcm16.length / sampleRate).toFixed(1);
  const langLabel = langChoice === "auto" ? t("auto") : langChoice.toUpperCase();
  // Apply the exact same Whisper DSP chain (180 Hz HPF + 1.2-5.5 kHz presence lift + RMS lift)
  // that the local daemon uses so raw/whispered phone audio arrives loud and crisp at Cloud STT.
  const rawBytes = new Uint8Array(pcm16.buffer, pcm16.byteOffset, pcm16.byteLength);
  const enhancedBytes = enhanceWhisperPcm16(rawBytes, sampleRate);
  const wavBlob = encodeWav16(enhancedBytes, sampleRate);
  const form = new FormData();
  form.append("file", wavBlob, "whisper.wav");
  form.append("language", langChoice);
  form.append("cleanup", String(cleanupChoice));
  if (turnstileToken && !cloudState.demoVerified) {
    form.append("turnstileToken", turnstileToken);
  }

  isTranscribingCloud = true;
  lastInlineError = null;
  renderPttUi();
  log(t("logCloudTranscribing", { s: durationSec, lang: langLabel }));

  let shouldResetTurnstile = false;
  try {
    const res = await fetch(CLOUD_TRANSCRIBE_URL, {
      method: "POST",
      credentials: "include",
      body: form,
    });
    const data = (await res.json().catch(() => ({}))) as {
      text?: string;
      rawTranscript?: string;
      code?: string;
      error?: string;
      latencyMs?: number;
      quota?: CloudQuota;
      demoVerified?: boolean;
    };
    const elapsed = data.latencyMs ?? Math.round(performance.now() - startedAt);

    if (data.demoVerified) {
      cloudState.demoVerified = true;
      turnstileToken = "";
      updateTurnstileVisibility();
    }

    if (data.quota) {
      cloudState.quota = data.quota;
      renderTranscriptUi();
    }

    if (data.code === "turnstile_required" || data.code === "turnstile_failed") {
      cloudState.demoVerified = false;
      cloudState.sessionLoaded = true;
      cloudState.turnstileRequired = Boolean(TURNSTILE_SITE_KEY);
      shouldResetTurnstile = true;
      const err = t("cloudTurnstileRequired");
      lastInlineError = err;
      log(err);
      updateTurnstileVisibility();
      turnstileSlot?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return { ok: false, error: err, latencyMs: elapsed };
    }
    if (data.code === "demo_limit_reached") {
      if (!data.quota) {
        cloudState.quota = { tier: "anon", used: 5, limit: 5, remaining: 0, unit: "requests", maxClipSec: 30 };
      }
      const err = t("cloudDemoLimit");
      lastInlineError = err;
      log(err);
      renderQuotaGate();
      updateTurnstileVisibility();
      return { ok: false, error: err, latencyMs: elapsed };
    }
    if (data.code === "quota_exceeded" || res.status === 402) {
      if (!data.quota && cloudState.quota) {
        cloudState.quota = { ...cloudState.quota, remaining: 0 };
      }
      const err = t("cloudQuotaExceeded");
      lastInlineError = err;
      log(err);
      renderQuotaGate();
      updateTurnstileVisibility();
      return { ok: false, error: err, latencyMs: elapsed };
    }
    if (res.status === 429) {
      const err = t("cloudRateLimit");
      lastInlineError = err;
      log(err);
      return { ok: false, error: err, latencyMs: elapsed };
    }
    if (!res.ok) {
      if (!cloudState.demoVerified) shouldResetTurnstile = true;
      const err = t("cloudError", { error: data.error ?? `HTTP ${res.status}` });
      lastInlineError = err;
      log(err);
      return { ok: false, error: err, latencyMs: elapsed };
    }

    const text = (data.text ?? "").trim();
    if (!text) {
      const err = t("cloudNoSpeech");
      lastInlineError = err;
      log(err);
      return { ok: false, error: err, latencyMs: elapsed };
    }

    log(t("logCloudDone", { ms: elapsed }));
    return { ok: true, text, rawTranscript: data.rawTranscript, latencyMs: elapsed };
  } catch (err) {
    if (!cloudState.demoVerified) shouldResetTurnstile = true;
    const msgErr = t("cloudError", { error: (err as Error).message });
    lastInlineError = msgErr;
    log(msgErr);
    return { ok: false, error: msgErr, latencyMs: Math.round(performance.now() - startedAt) };
  } finally {
    if (shouldResetTurnstile) {
      resetTurnstileWidget();
    }
    isTranscribingCloud = false;
    renderPttUi();
  }
}

async function transcribeWithCloudWhisper(pcm16: Int16Array, sampleRate: number) {
  const result = await runCloudTranscription(pcm16, sampleRate);
  if (result.ok) {
    appendOrSetTranscript(result.text, result.rawTranscript, true, "cloud");
  }
}

async function stopRecording() {
  if (!isRecording) return;
  sessionSeq++;
  const usedDaemon = recordingUsingDaemon;
  isRecording = false;
  recordMode = "none";
  await cleanupAudioResources();
  renderPttUi();

  const totalLen = pcmChunks.reduce((acc, c) => acc + c.length, 0);
  if (totalLen < recordSampleRate * 0.2) {
    log(t("logTooShort"));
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

  if (!usedDaemon) {
    await transcribeWithCloudWhisper(pcm16, targetSr);
    return;
  }

  // Lightweight Cloud Daemon mode: transcribe in Cloud AI on the phone, then send only the
  // encrypted final text to the computer daemon so it pastes straight at the active cursor (~50 MB RAM).
  if (isCloudDaemonHost()) {
    const result = await runCloudTranscription(pcm16, targetSr);
    if (!result.ok) return;
    const pasteAtCursor = selectedOutput === "cursor";
    appendOrSetTranscript(result.text, result.rawTranscript, !pasteAtCursor, "cloud");
    if (pasteAtCursor && isPairedConnected()) {
      const msgId = randomToken(6);
      cloudPastedMsgIds.add(msgId);
      pttBtn.classList.add("sent");
      window.setTimeout(() => pttBtn.classList.remove("sent"), 1200);
      await sendEncrypted({
        kind: "text",
        id: msgId,
        text: result.text,
        autoEnter: autoEnterEnabled,
      });
    }
    return;
  }

  pttBtn.classList.add("sent");
  window.setTimeout(() => pttBtn.classList.remove("sent"), 1200);

  const bytes = new Uint8Array(pcm16.buffer);
  const pasteAtCursor = !isWebClientHost() && selectedOutput === "cursor";
  log(
    t("logTranscribing", {
      s: (outLen / targetSr).toFixed(1),
      lang: selectedLang === "auto" ? t("auto") : selectedLang.toUpperCase(),
    }),
  );
  if (isWebClientHost()) {
    setRemoteTranscribing();
  }
  const frames = buildAudioMessages(bytes, {
    id: randomToken(6),
    sampleRate: targetSr,
    language: selectedLang,
    autoEnter: pasteAtCursor && autoEnterEnabled,
    cleanup: cleanupEnabled,
    paste: pasteAtCursor,
  });
  for (const frame of frames) {
    await sendEncrypted(frame);
  }
}

pttBtn.addEventListener("pointerdown", (e) => {
  if (pttBtn.disabled) return;
  if (e.button !== 0 && e.pointerType === "mouse") return;
  e.preventDefault();

  if (pendingShortTapTimer !== null) {
    window.clearTimeout(pendingShortTapTimer);
    pendingShortTapTimer = null;
  }

  // Tapping the circle while in hands-free locked mode stops & sends.
  if (isRecording && recordMode === "locked") {
    void stopRecording();
    return;
  }

  const now = performance.now();
  // Second tap within window -> hands-free locked recording until Stop is pressed.
  if (lastTapReleaseAt > 0 && now - lastTapReleaseAt <= DOUBLE_TAP_WINDOW_MS) {
    lastTapReleaseAt = 0;
    activePointerId = null;
    void startRecording("locked");
    return;
  }

  // First press -> start Push-to-Talk hold immediately.
  pointerDownAt = now;
  activePointerId = e.pointerId;
  try {
    pttBtn.setPointerCapture(e.pointerId);
  } catch {
    // ignore
  }
  void startRecording("hold");
});

function handlePointerEnd(e: PointerEvent, cancelled: boolean) {
  if (recordMode === "locked") return;
  if (activePointerId === null || e.pointerId !== activePointerId) return;
  activePointerId = null;

  if (cancelled) {
    void abortRecording(true);
    return;
  }

  const heldMs = performance.now() - pointerDownAt;
  if (heldMs < HOLD_THRESHOLD_MS) {
    // Quick tap: abort quietly and listen briefly for a second tap (double-tap to lock).
    lastTapReleaseAt = performance.now();
    void abortRecording(true);
    pendingShortTapTimer = window.setTimeout(() => {
      pendingShortTapTimer = null;
      if (!isRecording && lastTapReleaseAt > 0) {
        lastTapReleaseAt = 0;
        log(t("logTooShort"));
      }
    }, DOUBLE_TAP_WINDOW_MS);
    return;
  }

  lastTapReleaseAt = 0;
  void stopRecording();
}

pttBtn.addEventListener("pointerup", (e) => handlePointerEnd(e, false));
pttBtn.addEventListener("pointercancel", (e) => handlePointerEnd(e, true));

// Keyboard support:
// - Enter on the mic button toggles hands-free recording.
// - Global Space (outside inputs/other controls): hold for PTT, tap to toggle hands-free.
// - Escape cancels an active recording.
pttBtn.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || pttBtn.disabled) return;
  e.preventDefault();
  if (isRecording) void stopRecording();
  else void startRecording("locked");
});

let spaceDownAt = 0;
let spaceStoppedRecording = false;

function isInteractiveNonPtt(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target === pttBtn || pttBtn.contains(target)) return false;
  return Boolean(
    target.closest("input, textarea, select, [contenteditable], button, a, summary"),
  );
}

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && profileMenuEl && !profileMenuEl.hidden) {
    setProfileMenuOpen(false);
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === "Escape" && isRecording) {
    e.preventDefault();
    spaceDownAt = 0;
    void abortRecording(false);
    return;
  }
  if (e.code !== "Space") return;
  if (pttBtn.disabled || isInteractiveNonPtt(e.target)) return;
  e.preventDefault();
  if (e.repeat) return;

  if (isRecording) {
    spaceStoppedRecording = true;
    spaceDownAt = 0;
    void stopRecording();
    return;
  }
  spaceStoppedRecording = false;
  spaceDownAt = performance.now();
  void startRecording("hold");
});

window.addEventListener("keyup", (e) => {
  if (e.code !== "Space") return;
  if (spaceStoppedRecording) {
    spaceStoppedRecording = false;
    return;
  }
  if (spaceDownAt === 0) return;
  const heldMs = performance.now() - spaceDownAt;
  spaceDownAt = 0;
  if (!isRecording) return;

  if (heldMs < HOLD_THRESHOLD_MS) {
    recordMode = "locked";
    renderPttUi();
  } else {
    void stopRecording();
  }
});

pttStopBtn?.addEventListener("click", () => void stopRecording());
pttCancelBtn?.addEventListener("click", () => void abortRecording(false));

transcriptBox.addEventListener("input", () => {
  if (!transcriptBox.value.trim()) renderRawTranscript();
  renderTranscriptUi();
  transcriptBox.classList.remove("fresh");
  void transcriptBox.offsetWidth;
  transcriptBox.classList.add("fresh");
  window.setTimeout(() => transcriptBox.classList.remove("fresh"), 900);
  if (!isPairedConnected()) {
    transcriptBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
});

transcriptCopyBtn?.addEventListener("click", async () => {
  const text = transcriptBox.value.trim();
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    transcriptCopyBtn.textContent = t("copied");
    transcriptCopyBtn.classList.add("copied");
    window.setTimeout(() => {
      transcriptCopyBtn.classList.remove("copied");
      transcriptCopyBtn.textContent = t("copy");
    }, 1600);
  } catch {
    transcriptBox.focus();
    transcriptBox.select();
  }
});

transcriptClearBtn?.addEventListener("click", () => {
  transcriptBox.value = "";
  renderRawTranscript();
  renderTranscriptUi();
  transcriptBox.classList.remove("fresh");
  void transcriptBox.offsetWidth;
  transcriptBox.classList.add("fresh");
  window.setTimeout(() => transcriptBox.classList.remove("fresh"), 900);
  if (!isPairedConnected()) {
    transcriptBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
});

async function sendText(autoEnter: boolean) {
  const val = textInput.value.trim();
  if (!val) return;
  textInput.value = "";
  log(autoEnter ? t("logSendingTextEnter") : t("logSendingText"));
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
  if (currentHost) {
    try {
      hostStorage.removeItem(HOST_KEY);
    } catch {
      // ignore
    }
    const existing = ws;
    currentHost = null;
    sharedKey = null;
    ws = null;
    clearRemoteTranscribeState();
    existing?.close();
    updateHostCard();
    setControlsEnabled(false);
    syncUnpairedStatus();
    log(t("logUnpaired"));
    return;
  }
  if (hasWebHostPairedDevices()) {
    disconnectWebHost(true);
  }
});

async function applyIncomingPairing(qr: QrPairingData) {
  const storedLocalWebHost = loadStoredWebHost();
  const useSessionStorage = Boolean(
    qr.hostKind === "web" && storedLocalWebHost && storedLocalWebHost.hostId === qr.hostId,
  );
  // Stop any previous client or web host socket cleanly before pairing the new target
  if (ws) {
    const prev = ws;
    ws = null;
    try {
      prev.close();
    } catch {
      // ignore
    }
  }
  if (!useSessionStorage && webHostWs) {
    disconnectWebHost(false);
  }
  hostStorage = useSessionStorage ? sessionStorage : localStorage;
  identity = await getOrCreateIdentity(hostStorage);
  pendingPairToken = qr.pairToken;
  currentHost = {
    hostId: qr.hostId,
    hostName: qr.hostName,
    hostPubKey: qr.hostPubKey,
    lanUrl: qr.lanUrl,
    relayUrl: qr.relayUrl,
    hostKind: qr.hostKind,
    sttMode: qr.sttMode,
    paired: false,
  };
  updateHostCard();
  sharedKey = await deriveSharedAesKey(identity.keyPair.privateKeyJwk, currentHost.hostPubKey);
  connectSocket(false);
}

window.addEventListener("hashchange", () => {
  if (!window.crypto?.subtle) return;
  const qr = parsePairingHash();
  if (qr) {
    void applyIncomingPairing(qr);
  }
});

async function boot() {
  wireThemeToggle();
  loadPrefs();
  loadLocalHistory();
  renderAll();
  void fetchCloudSession();
  if (!window.crypto?.subtle) {
    setStatus("err", "needsHttps");
    log(t("logNeedsHttps"));
    return;
  }

  const qr = parsePairingHash();
  if (qr) {
    await applyIncomingPairing(qr);
    return;
  }

  const storedLocalWebHost = loadStoredWebHost();
  let useSessionStorage = false;
  const savedSession = sessionStorage.getItem(HOST_KEY);
  if (savedSession) {
    useSessionStorage = true;
    hostStorage = sessionStorage;
    currentHost = JSON.parse(savedSession) as StoredHost;
  } else {
    const savedLocal = localStorage.getItem(HOST_KEY);
    if (savedLocal) {
      hostStorage = localStorage;
      currentHost = JSON.parse(savedLocal) as StoredHost;
    }
  }

  identity = await getOrCreateIdentity(useSessionStorage ? sessionStorage : localStorage);

  if (!currentHost && storedLocalWebHost?.active && Object.keys(storedLocalWebHost.pairedDevices).length > 0) {
    webHost = storedLocalWebHost;
    await initWebHostKeys();
    connectWebHostRelay();
  }

  updateHostCard();
  if (!currentHost) {
    setControlsEnabled(false);
    syncUnpairedStatus();
    renderIdleActivityLog();
    return;
  }

  sharedKey = await deriveSharedAesKey(identity.keyPair.privateKeyJwk, currentHost.hostPubKey);
  connectSocket(false);
}

void boot();
