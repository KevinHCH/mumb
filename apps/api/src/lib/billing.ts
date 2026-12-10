import { eq } from "drizzle-orm";
import { subscription, user, type AppDb } from "../db";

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
  metadata?: Record<string, unknown> | null;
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
  now = new Date(),
): Promise<{ synced: boolean; userId?: string; plan?: "free" | "pro" }> {
  let userId =
    (typeof data.customer?.externalId === "string" && data.customer.externalId.trim()) ||
    (typeof data.metadata?.referenceId === "string" && data.metadata.referenceId.trim()) ||
    undefined;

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
