import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { createAuth } from "../auth";
import {
  account,
  anonQuota,
  createDb,
  subscription,
  usageLedger,
  user,
  userActivity,
  userPresence,
} from "../db";
import type { ApiEnv } from "../env";
import { isAdminEmail } from "../lib/activity";
import { sendAdminTestEmail } from "../lib/email";
import { currentUtcDay, currentUtcMonth, estimateProviderCostUsd } from "../lib/quota";

const admin = new Hono<{ Bindings: ApiEnv }>();

admin.use("*", async (c, next) => {
  const auth = createAuth(c.env);
  const session = await auth.api.getSession({ headers: c.req.raw.headers }).catch(() => null);
  if (!session?.user || !isAdminEmail(session.user.email, c.env.ADMIN_EMAILS)) {
    return c.json({ error: "Not found" }, 404);
  }
  await next();
});

admin.get("/overview", async (c) => {
  const db = createDb(c.env.DB);
  const now = new Date();
  const month = currentUtcMonth(now);
  const today = currentUtcDay(now);
  const day24hAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const day7dAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const day7dStr = currentUtcDay(day7dAgo);

  const [users, accounts, subs, presences, allUsage, allAnonRows, recentEvents] = await Promise.all([
    db.select().from(user).orderBy(desc(user.createdAt)),
    db
      .select({ userId: account.userId, providerId: account.providerId })
      .from(account),
    db.select().from(subscription),
    db.select().from(userPresence),
    db.select().from(usageLedger),
    db.select().from(anonQuota),
    db.select().from(userActivity).orderBy(desc(userActivity.createdAt)).limit(40),
  ]);

  const providersByUser = new Map<string, string[]>();
  for (const a of accounts) {
    const list = providersByUser.get(a.userId) ?? [];
    if (!list.includes(a.providerId)) list.push(a.providerId);
    providersByUser.set(a.userId, list);
  }

  const subByUser = new Map(subs.map((s) => [s.userId, s]));
  const presenceByUser = new Map(presences.map((p) => [p.userId, p]));
  const emailByUser = new Map(users.map((u) => [u.id, u.email]));

  const monthSecByUser = new Map<string, number>();
  const monthCostByUser = new Map<string, number>();
  const totalSecByUser = new Map<string, number>();
  const totalCostByUser = new Map<string, number>();
  let monthSeconds = 0;
  let monthCostUsd = 0;
  let allTimeUserSeconds = 0;
  let allTimeUserCostUsd = 0;

  for (const u of allUsage) {
    const cost = estimateProviderCostUsd(u.provider, u.durationSec);
    totalSecByUser.set(u.userId, (totalSecByUser.get(u.userId) ?? 0) + u.durationSec);
    totalCostByUser.set(u.userId, (totalCostByUser.get(u.userId) ?? 0) + cost);
    allTimeUserSeconds += u.durationSec;
    allTimeUserCostUsd += cost;
    if (u.month === month) {
      monthSecByUser.set(u.userId, (monthSecByUser.get(u.userId) ?? 0) + u.durationSec);
      monthCostByUser.set(u.userId, (monthCostByUser.get(u.userId) ?? 0) + cost);
      monthSeconds += u.durationSec;
      monthCostUsd += cost;
    }
  }

  let signups24h = 0;
  let signups7d = 0;
  let active24h = 0;
  let active7d = 0;
  let proUsers = 0;
  let compUsers = 0;

  const userRows = users.map((u) => {
    const sub = subByUser.get(u.id);
    const pres = presenceByUser.get(u.id);
    const isAdmin = isAdminEmail(u.email, c.env.ADMIN_EMAILS);
    const effectivePlan: "free" | "pro" | "comp" = !sub
      ? isAdmin
        ? "comp"
        : "free"
      : sub.plan === "comp" && sub.status === "active"
        ? "comp"
        : sub.plan === "pro" && (sub.status === "active" || sub.status === "trialing")
          ? "pro"
          : "free";

    if (u.createdAt >= day24hAgo) signups24h++;
    if (u.createdAt >= day7dAgo) signups7d++;
    if (pres?.lastSeenAt && pres.lastSeenAt >= day24hAgo) active24h++;
    if (pres?.lastSeenAt && pres.lastSeenAt >= day7dAgo) active7d++;
    if (effectivePlan === "pro") proUsers++;
    if (effectivePlan === "comp") compUsers++;

    return {
      id: u.id,
      name: u.name,
      email: u.email,
      isAdmin,
      providers: providersByUser.get(u.id) ?? [],
      plan: effectivePlan,
      status: sub?.status ?? "active",
      monthSeconds: monthSecByUser.get(u.id) ?? 0,
      monthCostUsd: Number((monthCostByUser.get(u.id) ?? 0).toFixed(4)),
      totalSeconds: totalSecByUser.get(u.id) ?? 0,
      totalCostUsd: Number((totalCostByUser.get(u.id) ?? 0).toFixed(4)),
      visitCount: pres?.visitCount ?? 0,
      lastLoginAt: pres?.lastLoginAt ? pres.lastLoginAt.toISOString() : null,
      lastSeenAt: pres?.lastSeenAt ? pres.lastSeenAt.toISOString() : null,
      createdAt: u.createdAt.toISOString(),
    };
  });

  // Sort most recently active first, then newest sign-up.
  userRows.sort((a, b) => {
    const tA = new Date(a.lastSeenAt ?? a.createdAt).getTime();
    const tB = new Date(b.lastSeenAt ?? b.createdAt).getTime();
    return tB - tA;
  });

  let anonClipsToday = 0;
  let anonClips7d = 0;
  let anonSeconds7d = 0;
  let anonMonthSeconds = 0;
  let anonAllTimeSeconds = 0;
  const anonMonthIps = new Set<string>();
  const anonAllTimeIps = new Set<string>();
  for (const r of allAnonRows) {
    anonAllTimeSeconds += r.seconds;
    anonAllTimeIps.add(r.ipHash);
    if (r.day.startsWith(month)) {
      anonMonthSeconds += r.seconds;
      anonMonthIps.add(r.ipHash);
    }
    if (r.day >= day7dStr) {
      anonClips7d += r.requests;
      anonSeconds7d += r.seconds;
    }
    if (r.day === today) anonClipsToday += r.requests;
  }

  const anonMonthCostUsd = estimateProviderCostUsd("cf-deepgram-nova-3", anonMonthSeconds);
  const anonAllTimeCostUsd = estimateProviderCostUsd("cf-deepgram-nova-3", anonAllTimeSeconds);
  const anonEstimatedCost7dUsd = estimateProviderCostUsd("cf-deepgram-nova-3", anonSeconds7d);

  const appMonthCostUsd = monthCostUsd + anonMonthCostUsd;
  const appAllTimeCostUsd = allTimeUserCostUsd + anonAllTimeCostUsd;
  const activeCloudUsersMonth = monthSecByUser.size;
  const costPerRegisteredUserMonthUsd = users.length > 0 ? appMonthCostUsd / users.length : 0;
  const costPerActiveCloudUserMonthUsd =
    activeCloudUsersMonth > 0 ? monthCostUsd / activeCloudUsersMonth : 0;
  const totalPeopleMonth = users.length + anonMonthIps.size;
  const costPerPersonMonthUsd = totalPeopleMonth > 0 ? appMonthCostUsd / totalPeopleMonth : 0;

  return c.json({
    month,
    stats: {
      totalUsers: users.length,
      signups24h,
      signups7d,
      active24h,
      active7d,
      proUsers,
      compUsers,
      monthSeconds,
      monthCostUsd: Number(monthCostUsd.toFixed(4)),
      allTimeUserSeconds,
      allTimeUserCostUsd: Number(allTimeUserCostUsd.toFixed(4)),
      anonClipsToday,
      anonClips7d,
      anonMonthSeconds,
      anonMonthCostUsd: Number(anonMonthCostUsd.toFixed(4)),
      anonAllTimeCostUsd: Number(anonAllTimeCostUsd.toFixed(4)),
      anonEstimatedCost7dUsd: Number(anonEstimatedCost7dUsd.toFixed(4)),
      anonUniqueIpsMonth: anonMonthIps.size,
      appMonthCostUsd: Number(appMonthCostUsd.toFixed(4)),
      appAllTimeCostUsd: Number(appAllTimeCostUsd.toFixed(4)),
      activeCloudUsersMonth,
      costPerRegisteredUserMonthUsd: Number(costPerRegisteredUserMonthUsd.toFixed(4)),
      costPerActiveCloudUserMonthUsd: Number(costPerActiveCloudUserMonthUsd.toFixed(4)),
      costPerPersonMonthUsd: Number(costPerPersonMonthUsd.toFixed(4)),
    },
    users: userRows,
    recentActivity: recentEvents.map((ev) => ({
      id: ev.id,
      userId: ev.userId,
      email: emailByUser.get(ev.userId) ?? ev.userId,
      event: ev.event,
      source: ev.source,
      createdAt: ev.createdAt.toISOString(),
    })),
  });
});

admin.post("/users/:userId/plan", async (c) => {
  const userId = c.req.param("userId");
  const body = (await c.req.json().catch(() => null)) as { plan?: string } | null;
  const plan = body?.plan;
  if (plan !== "free" && plan !== "pro" && plan !== "comp") {
    return c.json({ error: "Invalid plan. Expected free, pro, or comp." }, 400);
  }

  const db = createDb(c.env.DB);
  const exists = await db.query.user.findFirst({ where: eq(user.id, userId), columns: { id: true } });
  if (!exists) {
    return c.json({ error: "User not found" }, 404);
  }

  const now = new Date();
  await db
    .insert(subscription)
    .values({
      userId,
      plan,
      status: "active",
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: subscription.userId,
      set: {
        plan,
        status: "active",
        updatedAt: now,
      },
    });

  return c.json({ ok: true, userId, plan });
});

admin.post("/users/:userId/reset-usage", async (c) => {
  const userId = c.req.param("userId");
  const db = createDb(c.env.DB);
  const month = currentUtcMonth();

  await db
    .delete(usageLedger)
    .where(and(eq(usageLedger.userId, userId), eq(usageLedger.month, month)));

  return c.json({ ok: true, userId, month });
});

admin.post("/test-email", async (c) => {
  const auth = createAuth(c.env);
  const session = await auth.api.getSession({ headers: c.req.raw.headers }).catch(() => null);
  if (!session?.user?.email) {
    return c.json({ error: "Not found" }, 404);
  }
  try {
    const res = await sendAdminTestEmail(c.env, session.user.email);
    return c.json({ ok: res.sent, to: session.user.email, messageId: res.messageId });
  } catch (err) {
    return c.json({ ok: false, error: (err as Error).message }, 502);
  }
});

export { admin as adminRoutes };
