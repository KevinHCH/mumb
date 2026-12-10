import { and, eq, sql } from "drizzle-orm";
import { anonQuota, subscription, usageLedger, type AppDb } from "../db";

export type PlanTier = "anon" | "free" | "pro" | "comp";

export const QUOTA_LIMITS = {
  anon: {
    dailyRequests: 5,
    maxClipSec: 30,
  },
  free: {
    monthlySeconds: 5 * 60, // 5 minutes / month cloud STT (local daemon is unlimited)
    maxClipSec: 60,
  },
  pro: {
    monthlySeconds: 10 * 60 * 60, // 10 hours / month cloud STT
    maxClipSec: 120,
  },
  comp: {
    monthlySeconds: 1000 * 60 * 60, // Unlimited internal / founder comp
    maxClipSec: 180,
  },
} as const;

export interface QuotaSnapshot {
  tier: PlanTier;
  unit: "requests" | "seconds";
  used: number;
  limit: number;
  remaining: number;
  maxClipSec: number;
  period: string;
  unlimited?: boolean;
}

/** Estimated USD cost per audio minute by cloud STT provider. */
export function estimateProviderCostUsd(provider: string, seconds: number): number {
  const minutes = Math.max(0, seconds) / 60;
  if (provider.includes("nova-3")) return minutes * 0.0052;
  if (provider.includes("groq")) return minutes * 0.00067;
  if (provider.includes("whisper")) return minutes * 0.0005;
  return minutes * 0.0052;
}

export function currentUtcDay(now = new Date()): string {
  return now.toISOString().slice(0, 10); // YYYY-MM-DD
}

export function currentUtcMonth(now = new Date()): string {
  return now.toISOString().slice(0, 7); // YYYY-MM
}

export async function getUserPlan(db: AppDb, userId: string, isAdmin = false): Promise<"free" | "pro" | "comp"> {
  if (isAdmin) return "comp";
  const row = await db.query.subscription.findFirst({
    where: eq(subscription.userId, userId),
  });
  if (!row) return "free";
  if (row.plan === "comp" && row.status === "active") {
    return "comp";
  }
  if (row.plan === "pro" && (row.status === "active" || row.status === "trialing")) {
    return "pro";
  }
  return "free";
}

export async function getUserMonthlyQuota(
  db: AppDb,
  userId: string,
  opts: { now?: Date; isAdmin?: boolean } = {},
): Promise<QuotaSnapshot> {
  const now = opts.now ?? new Date();
  const tier = await getUserPlan(db, userId, Boolean(opts.isAdmin));
  const month = currentUtcMonth(now);
  const [agg] = await db
    .select({
      totalSec: sql<number>`coalesce(sum(${usageLedger.durationSec}), 0)`,
    })
    .from(usageLedger)
    .where(and(eq(usageLedger.userId, userId), eq(usageLedger.month, month)));

  const used = Number(agg?.totalSec ?? 0);
  const limit = QUOTA_LIMITS[tier].monthlySeconds;
  const unlimited = tier === "comp";
  return {
    tier,
    unit: "seconds",
    used,
    limit,
    remaining: unlimited ? limit : Math.max(0, limit - used),
    maxClipSec: QUOTA_LIMITS[tier].maxClipSec,
    period: month,
    unlimited,
  };
}

export async function recordUserUsage(
  db: AppDb,
  params: { userId: string; durationSec: number; provider: string; now?: Date },
): Promise<void> {
  const now = params.now ?? new Date();
  await db.insert(usageLedger).values({
    id: crypto.randomUUID(),
    userId: params.userId,
    month: currentUtcMonth(now),
    durationSec: Math.max(1, Math.round(params.durationSec)),
    provider: params.provider,
    createdAt: now,
  });
}

export async function getAnonDailyQuota(db: AppDb, ipHash: string, now = new Date()): Promise<QuotaSnapshot> {
  const day = currentUtcDay(now);
  const row = await db.query.anonQuota.findFirst({
    where: and(eq(anonQuota.ipHash, ipHash), eq(anonQuota.day, day)),
  });
  const used = row?.requests ?? 0;
  const limit = QUOTA_LIMITS.anon.dailyRequests;
  return {
    tier: "anon",
    unit: "requests",
    used,
    limit,
    remaining: Math.max(0, limit - used),
    maxClipSec: QUOTA_LIMITS.anon.maxClipSec,
    period: day,
  };
}

export async function recordAnonUsage(
  db: AppDb,
  params: { ipHash: string; durationSec: number; now?: Date },
): Promise<QuotaSnapshot> {
  const now = params.now ?? new Date();
  const day = currentUtcDay(now);
  const sec = Math.max(1, Math.round(params.durationSec));

  await db
    .insert(anonQuota)
    .values({
      ipHash: params.ipHash,
      day,
      requests: 1,
      seconds: sec,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [anonQuota.ipHash, anonQuota.day],
      set: {
        requests: sql`${anonQuota.requests} + 1`,
        seconds: sql`${anonQuota.seconds} + ${sec}`,
        updatedAt: now,
      },
    });

  return getAnonDailyQuota(db, params.ipHash, now);
}
