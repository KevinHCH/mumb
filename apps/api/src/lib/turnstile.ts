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
