import { eq } from "drizzle-orm";
import { subscription, user, type AppDb } from "../db";
import type { ApiEnv } from "../env";

// A sandbox checkout must never be shown as a real purchase on mumb.sh.
export function billingEnabled(env: ApiEnv): env is ApiEnv & {
  POLAR_ACCESS_TOKEN: string;
  POLAR_PRO_PRODUCT_ID: string;
  POLAR_WEBHOOK_SECRET: string;
} {
  if (!env.POLAR_ACCESS_TOKEN || !env.POLAR_PRO_PRODUCT_ID || !env.POLAR_WEBHOOK_SECRET) return false;
  return env.POLAR_SERVER === "production" ||
    (env.POLAR_SERVER === "sandbox" && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(env.BETTER_AUTH_URL ?? ""));
}

export interface PolarSubscriptionEventData {
  id: string;
  status: string;
  productId?: string | null;
  currentPeriodEnd?: Date | string | null;
  customer?: {
    id?: string | null;
    externalId?: string | null;
    email?: string | null;
  } | null;
}

const SUBSCRIPTION_WEBHOOK_EVENTS = new Set([
  "subscription.created",
  "subscription.active",
  "subscription.updated",
  "subscription.canceled",
  "subscription.revoked",
]);

function decodeBase64Bytes(value: string): Uint8Array<ArrayBuffer> | null {
  try {
    const decoded = atob(value);
    const bytes = new Uint8Array(new ArrayBuffer(decoded.length));
    for (let i = 0; i < decoded.length; i++) {
      bytes[i] = decoded.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) return false;
  for (let i = 0; i < a.byteLength; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function webhookSigningKeyCandidates(secret: string): Uint8Array<ArrayBuffer>[] {
  const trimmed = secret.trim();
  const utf8Encoded = new TextEncoder().encode(trimmed);
  const utf8Key = new Uint8Array(new ArrayBuffer(utf8Encoded.byteLength));
  utf8Key.set(utf8Encoded);
  const keys: Uint8Array<ArrayBuffer>[] = [utf8Key];
  const remainder = trimmed.startsWith("whsec_") ? trimmed.slice(6) : trimmed;
  const decoded = decodeBase64Bytes(remainder);
  if (decoded && decoded.byteLength > 0 && !bytesEqual(decoded, utf8Key)) {
    keys.push(decoded);
  }
  return keys;
}

/**
 * Verifies Standard Webhooks signatures sent by Polar (both legacy UTF-8 `polar_whs_` secrets
 * and Standard Webhooks base64 `whsec_` secrets) using constant-time Web Crypto HMAC-SHA256.
 */
export async function verifyPolarWebhookSignature(params: {
  rawBody: string;
  headers: {
    webhookId: string | null;
    webhookTimestamp: string | null;
    webhookSignature: string | null;
  };
  secret: string;
  nowSec?: number;
  toleranceSec?: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { rawBody, headers, secret, nowSec = Math.floor(Date.now() / 1000), toleranceSec = 300 } = params;
  const { webhookId, webhookTimestamp, webhookSignature } = headers;
  if (!webhookId || !webhookTimestamp || !webhookSignature) {
    return { ok: false, error: "Missing required webhook headers" };
  }
  const ts = Number(webhookTimestamp);
  if (!Number.isFinite(ts) || Math.abs(nowSec - ts) > toleranceSec) {
    return { ok: false, error: "Webhook timestamp outside tolerance" };
  }

  const signedContent = new TextEncoder().encode(`${webhookId}.${webhookTimestamp}.${rawBody}`);
  const keys = await Promise.all(
    webhookSigningKeyCandidates(secret).map((rawKey) =>
      crypto.subtle.importKey("raw", rawKey, { name: "HMAC", hash: "SHA-256" }, false, ["verify"]),
    ),
  );

  for (const part of webhookSignature.trim().split(/\s+/)) {
    const comma = part.indexOf(",");
    if (comma <= 0) continue;
    const version = part.slice(0, comma);
    const sigB64 = part.slice(comma + 1);
    if (version !== "v1" || !sigB64) continue;
    const sigBytes = decodeBase64Bytes(sigB64);
    if (!sigBytes) continue;
    for (const key of keys) {
      const valid = await crypto.subtle.verify("HMAC", key, sigBytes, signedContent);
      if (valid) return { ok: true };
    }
  }

  return { ok: false, error: "No matching signature found" };
}

export function extractPolarSubscriptionEvent(payload: unknown): {
  type: string;
  data: PolarSubscriptionEventData | null;
} {
  if (!payload || typeof payload !== "object") {
    return { type: "", data: null };
  }
  const rec = payload as Record<string, unknown>;
  const type = typeof rec.type === "string" ? rec.type : "";
  if (!SUBSCRIPTION_WEBHOOK_EVENTS.has(type)) {
    return { type, data: null };
  }
  const raw = rec.data;
  if (!raw || typeof raw !== "object") {
    return { type, data: null };
  }
  const d = raw as Record<string, unknown>;
  const id = typeof d.id === "string" ? d.id : "";
  const status = typeof d.status === "string" ? d.status : "";
  if (!id || !status) {
    return { type, data: null };
  }
  const productId =
    typeof d.product_id === "string"
      ? d.product_id
      : typeof d.productId === "string"
        ? d.productId
        : null;
  const currentPeriodEnd =
    typeof d.current_period_end === "string"
      ? d.current_period_end
      : typeof d.currentPeriodEnd === "string"
        ? d.currentPeriodEnd
        : null;
  const rawCustomer = d.customer && typeof d.customer === "object"
    ? (d.customer as Record<string, unknown>)
    : null;
  const customer = rawCustomer
    ? {
        id: typeof rawCustomer.id === "string" ? rawCustomer.id : null,
        externalId:
          typeof rawCustomer.external_id === "string"
            ? rawCustomer.external_id
            : typeof rawCustomer.externalId === "string"
              ? rawCustomer.externalId
              : null,
        email: typeof rawCustomer.email === "string" ? rawCustomer.email : null,
      }
    : null;

  return {
    type,
    data: { id, status, productId, currentPeriodEnd, customer },
  };
}

type SubStatus = "active" | "trialing" | "past_due" | "canceled" | "revoked";

function normalizeStatus(raw: string): SubStatus {
  const s = raw.toLowerCase();
  if (s === "active") return "active";
  if (s === "trialing") return "trialing";
  if (s === "past_due") return "past_due";
  if (s === "revoked") return "revoked";
  return "canceled";
}

function parseDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Resolves the Better Auth user from a Polar subscription webhook payload
 * and upserts their subscription status into D1.
 */
export async function syncPolarSubscription(
  db: AppDb,
  data: PolarSubscriptionEventData,
  proProductId: string,
  now = new Date(),
): Promise<{ synced: boolean; userId?: string; plan?: "free" | "pro" }> {
  if (!proProductId || data.productId !== proProductId) return { synced: false };
  let userId = data.customer?.externalId?.trim() || undefined;

  if (!userId && data.customer?.email) {
    const found = await db.query.user.findFirst({
      where: eq(user.email, data.customer.email.toLowerCase()),
      columns: { id: true },
    });
    userId = found?.id;
  }

  if (!userId) {
    return { synced: false };
  }

  // Never downgrade an admin-granted comp/unlimited account via Polar webhook.
  const existing = await db.query.subscription.findFirst({
    where: eq(subscription.userId, userId),
  });
  if (existing?.plan === "comp" && existing.status === "active") {
    return { synced: true, userId, plan: "pro" };
  }

  const status = normalizeStatus(data.status);
  const plan: "free" | "pro" = status === "active" || status === "trialing" ? "pro" : "free";
  if (existing?.polarSubscriptionId && existing.polarSubscriptionId !== data.id && plan === "free") {
    // A delayed cancellation of an earlier subscription must not cancel a newer one.
    return { synced: false };
  }
  const currentPeriodEnd = parseDate(data.currentPeriodEnd);

  await db
    .insert(subscription)
    .values({
      userId,
      plan,
      status,
      polarCustomerId: data.customer?.id ?? null,
      polarSubscriptionId: data.id,
      polarProductId: data.productId ?? null,
      currentPeriodEnd,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: subscription.userId,
      set: {
        plan,
        status,
        polarCustomerId: data.customer?.id ?? null,
        polarSubscriptionId: data.id,
        polarProductId: data.productId ?? null,
        currentPeriodEnd,
        updatedAt: now,
      },
    });

  return { synced: true, userId, plan };
}
