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
