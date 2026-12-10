import { desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { createAuth, isAllowedOrigin } from "./auth";
import { createDb, schema } from "./db";
import type { ApiEnv } from "./env";
import { isAdminEmail, recordUserActivity } from "./lib/activity";
import {
  canonicalizeEmail,
  checkSignupGuards,
  domainHasMx,
  extractDomain,
  hashCanonicalEmail,
  isDisposableEmail,
  recordSignupSuccess,
} from "./lib/email-guard";
import { getAnonDailyQuota, getUserMonthlyQuota } from "./lib/quota";
import { hashIp, verifyTurnstileToken } from "./lib/turnstile";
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
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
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

  const features = {
    github: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
    google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    polar: Boolean(env.POLAR_ACCESS_TOKEN && env.POLAR_PRO_PRODUCT_ID),
    turnstile: Boolean(env.TURNSTILE_SECRET_KEY),
  };

  if (session?.user) {
    const isAdmin = isAdminEmail(session.user.email, env.ADMIN_EMAILS);
    const source = c.req.query("source") || "app";
    const [quota, accounts] = await Promise.all([
      getUserMonthlyQuota(db, session.user.id, { isAdmin }),
      db
        .select({ providerId: schema.account.providerId })
        .from(schema.account)
        .where(eq(schema.account.userId, session.user.id))
        .orderBy(desc(schema.account.updatedAt))
        .limit(1)
        .catch(() => []),
      recordUserActivity(db, { userId: session.user.id, event: "visit", source }).catch(() => {}),
    ]);
    const rawProvider = accounts[0]?.providerId ?? "credential";
    const authProvider =
      rawProvider === "google" || rawProvider === "github" ? rawProvider : "email";
    return c.json({
      authenticated: true,
      isAdmin,
      authProvider,
      user: {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        image: session.user.image ?? null,
      },
      plan: quota.tier,
      quota,
      features,
    });
  }

  const ip = c.req.header("cf-connecting-ip") ?? "unknown";
  const ipHash = await hashIp(ip, env.BETTER_AUTH_SECRET || "mumb-dev-salt");
  const quota = await getAnonDailyQuota(db, ipHash);

  return c.json({
    authenticated: false,
    isAdmin: false,
    user: null,
    plan: "anon",
    quota,
    features,
  });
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

app.on(["GET", "POST"], "/api/auth/*", async (c) => {
  const env = c.env;
  if (c.req.method === "POST" && env.AUTH_LIMITER && !c.req.path.endsWith("/polar/webhooks")) {
    const ip = c.req.header("cf-connecting-ip") ?? "unknown";
    const { success } = await env.AUTH_LIMITER.limit({ key: `auth:${ip}` });
    if (!success) {
      return c.json({ error: "Too many authentication attempts. Try again shortly." }, 429);
    }
  }
  const auth = createAuth(env);
  return auth.handler(c.req.raw);
});

app.route("/api/admin", adminRoutes);
app.post("/api/transcribe", handleTranscribe);

app.get("/", (c) => c.json({ ok: true }));

export default app;
