export interface TurnstileResult {
  ok: boolean;
  errorCodes?: string[];
}

/**
 * Verifies a Cloudflare Turnstile token server-side via siteverify.
 * Never trust client-side Turnstile state without this check.
 */
export async function verifyTurnstileToken(params: {
  secretKey: string;
  token: string;
  remoteIp?: string;
  fetchImpl?: typeof fetch;
}): Promise<TurnstileResult> {
  const { secretKey, token, remoteIp, fetchImpl = fetch } = params;
  if (!token || token.length > 2048) {
    return { ok: false, errorCodes: ["missing-input-response"] };
  }

  const form = new URLSearchParams();
  form.set("secret", secretKey);
  form.set("response", token);
  if (remoteIp && remoteIp !== "unknown") {
    form.set("remoteip", remoteIp);
  }

  const res = await fetchImpl("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: form.toString(),
  });

  if (!res.ok) {
    return { ok: false, errorCodes: [`http-${res.status}`] };
  }

  const data = (await res.json()) as { success?: boolean; "error-codes"?: string[] };
  return {
    ok: Boolean(data.success),
    errorCodes: data["error-codes"],
  };
}

export const DEMO_PASS_COOKIE = "mumb_demo_pass";
export const DEMO_PASS_TTL_SEC = 12 * 60 * 60; // 12 hours

/**
 * Computes a non-reversible SHA-256 hash of an IP address scoped with a server salt
 * so daily anonymous quotas work without storing raw user IPs in D1.
 */
export async function hashIp(ip: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function signDemoPass(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return toBase64Url(new Uint8Array(sig));
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Issues a short-lived HMAC-signed token bound to the hashed client IP so anonymous demo users
 * only have to pass Turnstile once per session instead of on every single dictation clip.
 */
export async function createDemoPassToken(
  ipHash: string,
  secret: string,
  ttlSec = DEMO_PASS_TTL_SEC,
  nowSec = Math.floor(Date.now() / 1000),
): Promise<string> {
  const exp = nowSec + ttlSec;
  const sig = await signDemoPass(`demo:${ipHash}:${exp}`, secret);
  return `${exp}.${sig}`;
}

export async function verifyDemoPassToken(
  token: string | null | undefined,
  ipHash: string,
  secret: string,
  nowSec = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  if (!token) return false;
  const dot = token.indexOf(".");
  if (dot <= 0) return false;
  const expStr = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!/^\d+$/.test(expStr) || !sig) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp <= nowSec) return false;
  const expected = await signDemoPass(`demo:${ipHash}:${exp}`, secret);
  return timingSafeEqualStr(sig, expected);
}

export function parseCookie(cookieHeader: string | undefined, name: string): string {
  if (!cookieHeader) return "";
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return "";
}

export function buildDemoPassCookie(
  token: string,
  opts: { isProdMumb: boolean; maxAgeSec?: number },
): string {
  const parts = [
    `${DEMO_PASS_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${opts.maxAgeSec ?? DEMO_PASS_TTL_SEC}`,
  ];
  if (opts.isProdMumb) {
    parts.push("Secure", "Domain=.mumb.sh");
  }
  return parts.join("; ");
}
