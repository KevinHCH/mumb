import disposableDomains from "disposable-email-domains";
import { and, eq, sql } from "drizzle-orm";
import { signupGuard, signupIpQuota, type AppDb } from "../db";
import { currentUtcDay } from "./quota";

export const MAX_SIGNUPS_PER_IP_DAY = 3;

const EXTRA_DISPOSABLE_DOMAINS = [
  "tempmail.org",
  "temp-mail.org",
  "temp-mail.io",
  "tenmail.org",
  "10mail.org",
  "10minutemail.com",
  "10minutemail.net",
  "guerrillamail.com",
  "guerrillamail.info",
  "guerrillamail.net",
  "guerrillamail.org",
  "sharklasers.com",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
  "mailinator.com",
  "maildrop.cc",
  "emailondeck.com",
  "tempail.com",
  "mohmal.com",
  "getnada.com",
  "nada.email",
  "dispostable.com",
  "trashmail.com",
  "mailnesia.com",
  "throwawaymail.com",
  "fakeinbox.com",
  "burnermail.io",
  "mytemp.email",
  "tmpmail.org",
  "tmpmail.net",
  "internxt.email",
];

let disposableSet: Set<string> | null = null;

function getDisposableSet(): Set<string> {
  if (!disposableSet) {
    disposableSet = new Set<string>(disposableDomains as string[]);
    for (const d of EXTRA_DISPOSABLE_DOMAINS) {
      disposableSet.add(d);
    }
  }
  return disposableSet;
}

/**
 * Normalizes an email address into its canonical anti-abuse form:
 * - lowercases & trims
 * - strips `+subaddress` tags (e.g. `alex+1@domain.com` -> `alex@domain.com`)
 * - normalizes `googlemail.com` -> `gmail.com` and strips dots in Gmail local part
 */
export function canonicalizeEmail(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase();
  const at = trimmed.indexOf("@");
  if (at <= 0 || at !== trimmed.lastIndexOf("@")) return null;

  let local = trimmed.slice(0, at);
  let domain = trimmed.slice(at + 1);
  if (!local || !domain || !domain.includes(".") || domain.startsWith(".") || domain.endsWith(".")) {
    return null;
  }

  // Strip +subaddressing (works across Gmail, Outlook, iCloud, Fastmail, Proton, etc.)
  const plus = local.indexOf("+");
  if (plus > 0) {
    local = local.slice(0, plus);
  }

  if (domain === "googlemail.com") {
    domain = "gmail.com";
  }
  if (domain === "gmail.com") {
    local = local.replace(/\./g, "");
  }

  if (!local) return null;
  return `${local}@${domain}`;
}

export function extractDomain(email: string): string | null {
  const at = email.lastIndexOf("@");
  if (at <= 0) return null;
  const domain = email.slice(at + 1).trim().toLowerCase();
  return domain.includes(".") ? domain : null;
}

/**
 * Checks whether an email's domain (or any parent domain, e.g. sub.yopmail.com)
 * belongs to a known disposable / temporary email provider.
 */
export function isDisposableEmail(email: string): boolean {
  const domain = extractDomain(email);
  if (!domain) return true;
  const set = getDisposableSet();
  const parts = domain.split(".");
  for (let i = 0; i <= parts.length - 2; i++) {
    const candidate = parts.slice(i).join(".");
    if (set.has(candidate)) return true;
  }
  return false;
}

/**
 * Verifies that a domain has MX records via Cloudflare DNS-over-HTTPS.
 * Fails open on network timeout so real users are never blocked by transient DNS hiccups.
 */
export async function domainHasMx(domain: string, fetchImpl: typeof fetch = fetch): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetchImpl(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=MX`,
      {
        headers: { accept: "application/dns-json" },
        signal: controller.signal,
      },
    );
    clearTimeout(timer);
    if (!res.ok) return true;
    const data = (await res.json()) as { Status?: number; Answer?: unknown[] };
    if (data.Status === 3) return false; // NXDOMAIN
    if (Array.isArray(data.Answer) && data.Answer.length > 0) return true;
    return false;
  } catch {
    return true;
  }
}

export async function hashCanonicalEmail(canonicalEmail: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`email:${salt}:${canonicalEmail}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function checkSignupGuards(
  db: AppDb,
  params: { canonicalEmailHash: string; ipHash: string; now?: Date },
): Promise<{ ok: true } | { ok: false; code: "duplicate_alias" | "ip_signup_limit"; message: string }> {
  const now = params.now ?? new Date();
  const day = currentUtcDay(now);

  const existing = await db.query.signupGuard.findFirst({
    where: eq(signupGuard.canonicalEmailHash, params.canonicalEmailHash),
  });
  if (existing) {
    return {
      ok: false,
      code: "duplicate_alias",
      message: "An account already exists for this email address.",
    };
  }

  const ipRow = await db.query.signupIpQuota.findFirst({
    where: and(eq(signupIpQuota.ipHash, params.ipHash), eq(signupIpQuota.day, day)),
  });
  if ((ipRow?.count ?? 0) >= MAX_SIGNUPS_PER_IP_DAY) {
    return {
      ok: false,
      code: "ip_signup_limit",
      message: "Too many accounts created from this network today. Try again tomorrow.",
    };
  }

  return { ok: true };
}

export async function recordSignupSuccess(
  db: AppDb,
  params: { canonicalEmailHash: string; ipHash: string; userId?: string; now?: Date },
): Promise<void> {
  const now = params.now ?? new Date();
  const day = currentUtcDay(now);

  await db
    .insert(signupGuard)
    .values({
      canonicalEmailHash: params.canonicalEmailHash,
      userId: params.userId ?? null,
      createdAt: now,
    })
    .onConflictDoNothing();

  await db
    .insert(signupIpQuota)
    .values({
      ipHash: params.ipHash,
      day,
      count: 1,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [signupIpQuota.ipHash, signupIpQuota.day],
      set: {
        count: sql`${signupIpQuota.count} + 1`,
        updatedAt: now,
      },
    });
}
