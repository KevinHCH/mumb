import { eq, sql } from "drizzle-orm";
import { userActivity, userPresence, type AppDb } from "../db";

export type ActivityEvent = "signup" | "signin" | "visit" | "transcribe";

const VISIT_DEDUPE_MS = 30 * 60 * 1000; // Log at most one 'visit' event per 30 min per user

export function parseAdminEmails(raw: string | undefined): Set<string> {
  if (!raw) return new Set();
  return new Set(
    raw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function isAdminEmail(email: string | null | undefined, adminEmailsRaw: string | undefined): boolean {
  if (!email) return false;
  return parseAdminEmails(adminEmailsRaw).has(email.trim().toLowerCase());
}

/**
 * Records privacy-safe session/usage telemetry (NEVER audio or transcript content).
 * Updates `user_presence` and inserts into `user_activity` (deduplicating rapid 'visit' reloads).
 */
export async function recordUserActivity(
  db: AppDb,
  params: { userId: string; event: ActivityEvent; source?: string; now?: Date },
): Promise<void> {
  const now = params.now ?? new Date();
  const source = params.source || "app";

  if (params.event === "visit") {
    const existing = await db.query.userPresence.findFirst({
      where: eq(userPresence.userId, params.userId),
    });
    const recentlySeen =
      existing?.lastSeenAt && now.getTime() - existing.lastSeenAt.getTime() < VISIT_DEDUPE_MS;

    await db
      .insert(userPresence)
      .values({
        userId: params.userId,
        lastLoginAt: null,
        lastSeenAt: now,
        visitCount: 1,
        lastSource: source,
      })
      .onConflictDoUpdate({
        target: userPresence.userId,
        set: {
          lastSeenAt: now,
          lastSource: source,
          visitCount: recentlySeen ? userPresence.visitCount : sql`${userPresence.visitCount} + 1`,
        },
      });

    if (recentlySeen) return;
  } else if (params.event === "signin" || params.event === "signup") {
    await db
      .insert(userPresence)
      .values({
        userId: params.userId,
        lastLoginAt: now,
        lastSeenAt: now,
        visitCount: 1,
        lastSource: source,
      })
      .onConflictDoUpdate({
        target: userPresence.userId,
        set: {
          lastLoginAt: now,
          lastSeenAt: now,
          lastSource: source,
          visitCount: sql`${userPresence.visitCount} + 1`,
        },
      });
  } else {
    await db
      .insert(userPresence)
      .values({
        userId: params.userId,
        lastLoginAt: null,
        lastSeenAt: now,
        visitCount: 1,
        lastSource: source,
      })
      .onConflictDoUpdate({
        target: userPresence.userId,
        set: {
          lastSeenAt: now,
          lastSource: source,
        },
      });
  }

  await db.insert(userActivity).values({
    id: crypto.randomUUID(),
    userId: params.userId,
    event: params.event,
    source,
    createdAt: now,
  });
}
