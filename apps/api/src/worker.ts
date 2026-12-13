import { Polar } from "@polar-sh/sdk";
import { desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { createAuth, isAllowedOrigin } from "./auth";
import { createDb, schema } from "./db";
import type { ApiEnv } from "./env";
import { isAdminEmail, recordUserActivity } from "./lib/activity";
import {
  billingEnabled,
  extractPolarSubscriptionEvent,
  syncPolarSubscription,
  verifyPolarWebhookSignature,
} from "./lib/billing";
import {
  canonicalizeEmail,
  checkSignupGuards,
  domainHasMx,
  extractDomain,
  hashCanonicalEmail,
  isDisposableEmail,
  recordSignupSuccess,
} from "./lib/email-guard";
import {
  getUserPreferences,
  normalizePreferencesPatch,
  upsertUserPreferences,
} from "./lib/preferences";
import { getAnonDailyQuota, getUserMonthlyQuota, getUserPlan } from "./lib/quota";
import {
  DEMO_PASS_COOKIE,
  hashIp,
  parseCookie,
  verifyDemoPassToken,
  verifyTurnstileToken,
} from "./lib/turnstile";
import { adminRoutes } from "./routes/admin";
import { handleTranscribe } from "./routes/transcribe";

const app = new Hono<{ Bindings: ApiEnv }>();

app.use(
  "*",
  cors({
    origin: (origin, c) => {
      const env = c.env as ApiEnv;
      if (isAllowedOrigin(origin, env.APP_ORIGIN)) return origin;
      return env.APP_ORIGIN || "https://mumb.sh";
    },
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["content-type", "authorization", "x-turnstile-token"],
    credentials: true,
    maxAge: 86400,
  }),
);

app.get("/health", (c) => c.json({ ok: true }));

app.get("/api/me", async (c) => {
  const env = c.env;
  const db = createDb(env.DB);
  const auth = createAuth(env);
  const session = await auth.api.getSession({ headers: c.req.raw.headers }).catch(() => null);

  const proCheckout = billingEnabled(env);
  const features = {
    github: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
    google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    polar: proCheckout,
    proCheckout,
    turnstile: Boolean(env.TURNSTILE_SECRET_KEY),
  };

  if (session?.user) {
    const isAdmin = isAdminEmail(session.user.email, env.ADMIN_EMAILS);
    const source = c.req.query("source") || "app";
    const [quota, accounts, preferences, subRows] = await Promise.all([
      getUserMonthlyQuota(db, session.user.id, { isAdmin }),
      db
        .select({ providerId: schema.account.providerId })
        .from(schema.account)
        .where(eq(schema.account.userId, session.user.id))
        .orderBy(desc(schema.account.updatedAt))
        .catch(() => []),
      getUserPreferences(db, session.user.id).catch(() => null),
      db
        .select({
          status: schema.subscription.status,
          currentPeriodEnd: schema.subscription.currentPeriodEnd,
        })
        .from(schema.subscription)
        .where(eq(schema.subscription.userId, session.user.id))
        .limit(1)
        .catch(() => []),
      recordUserActivity(db, { userId: session.user.id, event: "visit", source }).catch(() => {}),
    ]);
    const rawProvider = accounts[0]?.providerId ?? "credential";
    const authProvider =
      rawProvider === "google" || rawProvider === "github" ? rawProvider : "email";
    const providers = Array.from(
      new Set(
        accounts.map((a) =>
          a.providerId === "google" || a.providerId === "github" ? a.providerId : "email",
        ),
      ),
    );
    const hasPassword = accounts.some((a) => a.providerId === "credential");
    const sub = subRows[0] ?? null;

    return c.json({
      authenticated: true,
      isAdmin,
      authProvider,
      providers,
      hasPassword,
      user: {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        emailVerified: Boolean(session.user.emailVerified),
        image: session.user.image ?? null,
      },
      plan: quota.tier,
      subscription: sub
        ? {
            status: sub.status,
            currentPeriodEnd: sub.currentPeriodEnd ? sub.currentPeriodEnd.toISOString() : null,
          }
        : null,
      preferences,
      quota,
      features,
    });
  }

  const ip = c.req.header("cf-connecting-ip") ?? "unknown";
  const salt = env.BETTER_AUTH_SECRET || "mumb-dev-salt";
  const ipHash = await hashIp(ip, salt);
  const cookieToken = parseCookie(c.req.header("cookie"), DEMO_PASS_COOKIE);
  const [quota, demoVerified] = await Promise.all([
    getAnonDailyQuota(db, ipHash),
    verifyDemoPassToken(cookieToken, ipHash, salt),
  ]);

  return c.json({
    authenticated: false,
    isAdmin: false,
    user: null,
    plan: "anon",
    quota,
    demoVerified,
    features,
  });
});

app.on(["PATCH", "PUT"], "/api/preferences", async (c) => {
  const env = c.env;
  const auth = createAuth(env);
  const session = await auth.api.getSession({ headers: c.req.raw.headers }).catch(() => null);
  if (!session?.user) {
    return c.json({ code: "unauthorized", message: "Sign in required." }, 401);
  }
  const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") {
    return c.json({ code: "bad_request", message: "Invalid JSON body." }, 400);
  }
  const patch = normalizePreferencesPatch(body);
  const db = createDb(env.DB);
  const preferences = await upsertUserPreferences(db, session.user.id, patch);
  return c.json({ ok: true, preferences });
});

app.delete("/api/account", async (c) => {
  const env = c.env;
  const auth = createAuth(env);
  const session = await auth.api.getSession({ headers: c.req.raw.headers }).catch(() => null);
  if (!session?.user) {
    return c.json({ code: "unauthorized", message: "Sign in required." }, 401);
  }
  const body = (await c.req.json().catch(() => ({}))) as { confirm?: string };
  const confirm = String(body.confirm ?? "").trim().toUpperCase();
  if (confirm !== "DELETE" && confirm !== "ELIMINAR") {
    return c.json({ code: "confirmation_required", message: "Confirmation text required." }, 400);
  }

  const db = createDb(env.DB);
  const userId = session.user.id;

  // Best-effort cancellation of any active Polar subscription before removing local user record.
  if (env.POLAR_ACCESS_TOKEN) {
    try {
      const [sub] = await db
        .select({ polarSubscriptionId: schema.subscription.polarSubscriptionId })
        .from(schema.subscription)
        .where(eq(schema.subscription.userId, userId))
        .limit(1);
      if (sub?.polarSubscriptionId) {
        const polarClient = new Polar({
          accessToken: env.POLAR_ACCESS_TOKEN,
          server: env.POLAR_SERVER === "production" ? "production" : "sandbox",
        });
        await polarClient.subscriptions.revoke({ id: sub.polarSubscriptionId }).catch(() => {});
      }
    } catch {
      // Never block account deletion on external billing API issues.
    }
  }

  // Sign out session first to emit clean Set-Cookie clearing headers.
  const signOutRes = await auth
    .handler(
      new Request(new URL("/api/auth/sign-out", c.req.raw.url), {
        method: "POST",
        headers: c.req.raw.headers,
        body: "{}",
      }),
    )
    .catch(() => null);

  await db.delete(schema.signupGuard).where(eq(schema.signupGuard.userId, userId)).catch(() => {});
  await db.delete(schema.user).where(eq(schema.user.id, userId));

  const res = c.json({ ok: true });
  const setCookie = signOutRes?.headers.get("set-cookie");
  if (setCookie) {
    res.headers.set("set-cookie", setCookie);
  }
  return res;
});

app.post("/api/auth/sign-up/email", async (c) => {
  const env = c.env;
  const ip = c.req.header("cf-connecting-ip") ?? "unknown";

  if (env.AUTH_LIMITER) {
    const { success } = await env.AUTH_LIMITER.limit({ key: `auth:${ip}` });
    if (!success) {
      return c.json({ code: "rate_limited", message: "Too many sign-up attempts. Try again shortly." }, 429);
    }
  }

  const rawText = await c.req.text().catch(() => "");
  let body: { name?: string; email?: string; password?: string; turnstileToken?: string } | null = null;
  try {
    body = JSON.parse(rawText);
  } catch {
    return c.json({ code: "bad_request", message: "Invalid JSON body." }, 400);
  }

  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const canonical = canonicalizeEmail(email);
  const domain = extractDomain(email);
  if (!canonical || !domain) {
    return c.json({ code: "invalid_email", message: "Please enter a valid email address." }, 400);
  }

  if (isDisposableEmail(email)) {
    return c.json(
      {
        code: "disposable_email",
        message: "Temporary or disposable email addresses are not allowed. Use a real email address.",
      },
      400,
    );
  }

  if (env.TURNSTILE_SECRET_KEY) {
    const token = String(c.req.header("x-turnstile-token") ?? body?.turnstileToken ?? "");
    const check = await verifyTurnstileToken({
      secretKey: env.TURNSTILE_SECRET_KEY,
      token,
      remoteIp: ip,
    });
    if (!check.ok) {
      return c.json(
        {
          code: token ? "turnstile_failed" : "turnstile_required",
          message: "Please complete the human verification challenge before creating an account.",
          errorCodes: check.errorCodes,
        },
        403,
      );
    }
  }

  const hasMx = await domainHasMx(domain);
  if (!hasMx) {
    return c.json(
      {
        code: "invalid_email_domain",
        message: "This email domain does not appear to accept mail. Use a valid email address.",
      },
      400,
    );
  }

  const db = createDb(env.DB);
  const salt = env.BETTER_AUTH_SECRET || "mumb-dev-salt";
  const [canonicalEmailHash, ipHash] = await Promise.all([
    hashCanonicalEmail(canonical, salt),
    hashIp(ip, salt),
  ]);

  const guard = await checkSignupGuards(db, { canonicalEmailHash, ipHash });
  if (!guard.ok) {
    return c.json(
      { code: guard.code, message: guard.message },
      guard.code === "ip_signup_limit" ? 429 : 409,
    );
  }

  // Forward a clean Request to Better Auth (strip custom turnstileToken field).
  const cleanPayload = JSON.stringify({
    name: body?.name ?? "",
    email,
    password: body?.password ?? "",
  });
  const headers = new Headers(c.req.raw.headers);
  headers.delete("content-length");
  headers.set("content-type", "application/json");

  const forwardedReq = new Request(c.req.raw.url, {
    method: "POST",
    headers,
    body: cleanPayload,
  });

  const auth = createAuth(env);
  const res = await auth.handler(forwardedReq);

  if (res.ok) {
    let createdUserId: string | undefined;
    try {
      const cloned = (await res.clone().json()) as { user?: { id?: string } };
      createdUserId = cloned?.user?.id;
    } catch {
      // ignore
    }
    await recordSignupSuccess(db, {
      canonicalEmailHash,
      ipHash,
      userId: createdUserId,
    });
    if (createdUserId) {
      await recordUserActivity(db, {
        userId: createdUserId,
        event: "signup",
        source: "email",
      }).catch(() => {});
    }
  }

  return res;
});

app.post("/api/auth/polar/webhooks", async (c) => {
  const env = c.env;
  if (!billingEnabled(env)) {
    return c.json({ code: "billing_disabled", message: "Polar billing is not enabled." }, 503);
  }
  const rawBody = await c.req.text();
  const check = await verifyPolarWebhookSignature({
    rawBody,
    headers: {
      webhookId: c.req.header("webhook-id") ?? null,
      webhookTimestamp: c.req.header("webhook-timestamp") ?? null,
      webhookSignature: c.req.header("webhook-signature") ?? null,
    },
    secret: env.POLAR_WEBHOOK_SECRET,
  });
  if (!check.ok) {
    return c.json({ message: `Webhook Error: ${check.error}` }, 400);
  }
  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return c.json({ message: "Invalid webhook JSON payload" }, 400);
  }
  const { data } = extractPolarSubscriptionEvent(payload);
  if (data) {
    await syncPolarSubscription(createDb(env.DB), data, env.POLAR_PRO_PRODUCT_ID);
  }
  return c.json({ received: true });
});

app.on(["GET", "POST"], "/api/auth/*", async (c) => {
  const env = c.env;
  if (c.req.path === "/api/auth/checkout" && !billingEnabled(env)) {
    return c.json({ code: "checkout_unavailable", message: "Pro checkout is currently unavailable." }, 503);
  }
  if (c.req.method === "POST" && env.AUTH_LIMITER && !c.req.path.endsWith("/polar/webhooks")) {
    const ip = c.req.header("cf-connecting-ip") ?? "unknown";
    const { success } = await env.AUTH_LIMITER.limit({ key: `auth:${ip}` });
    if (!success) {
      return c.json({ error: "Too many authentication attempts. Try again shortly." }, 429);
    }
  }
  const auth = createAuth(env);
  if (c.req.method === "POST" && c.req.path === "/api/auth/checkout") {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session?.user) return c.json({ code: "unauthorized", message: "Sign in required." }, 401);
    const plan = await getUserPlan(
      createDb(env.DB),
      session.user.id,
      isAdminEmail(session.user.email, env.ADMIN_EMAILS),
    );
    if (plan !== "free") {
      return c.json({ code: "already_subscribed", message: "Your account already has Pro access." }, 409);
    }
    // Let Polar resolve the configured Pro price. Keep the product and return URL server-side.
    const headers = new Headers(c.req.raw.headers);
    headers.delete("content-length");
    headers.set("content-type", "application/json");
    return auth.handler(new Request(c.req.url, {
      method: "POST",
      headers,
      body: JSON.stringify({ slug: "pro", allowTrial: false }),
    }));
  }
  return auth.handler(c.req.raw);
});

app.route("/api/admin", adminRoutes);
app.post("/api/transcribe", handleTranscribe);

app.get("/", (c) => c.json({ ok: true }));

export default app;
