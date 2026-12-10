import { checkout, polar, portal, webhooks } from "@polar-sh/better-auth";
import { Polar } from "@polar-sh/sdk";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createDb, schema } from "./db";
import type { ApiEnv } from "./env";
import { recordUserActivity } from "./lib/activity";
import { syncPolarSubscription } from "./lib/billing";
import { sendResetPasswordEmail, sendVerificationEmail } from "./lib/email";
import { getUserPreferences, resolveEmailLang } from "./lib/preferences";

export function isAllowedOrigin(origin: string | null, appOrigin = "https://mumb.sh"): boolean {
  if (!origin) return false;
  if (origin === appOrigin || origin === "https://mumb.sh" || origin === "https://www.mumb.sh") return true;
  if (/^https:\/\/[a-z0-9-]+\.mumb\.sh$/.test(origin)) return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  return false;
}

export function createAuth(env: ApiEnv) {
  const db = createDb(env.DB);
  const appOrigin = (env.APP_ORIGIN || "https://mumb.sh").replace(/\/$/, "");
  const baseURL = (env.BETTER_AUTH_URL || "https://api.mumb.sh").replace(/\/$/, "");
  const isProdMumb = baseURL.includes("mumb.sh");

  const socialProviders: Record<string, { clientId: string; clientSecret: string }> = {};
  if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
    socialProviders.github = {
      clientId: env.GITHUB_CLIENT_ID,
      clientSecret: env.GITHUB_CLIENT_SECRET,
    };
  }
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    socialProviders.google = {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    };
  }

  const plugins = [];
  if (env.POLAR_ACCESS_TOKEN) {
    const polarClient = new Polar({
      accessToken: env.POLAR_ACCESS_TOKEN,
      server: env.POLAR_SERVER === "production" ? "production" : "sandbox",
    });

    const checkoutPlugin = checkout({
      products: env.POLAR_PRO_PRODUCT_ID
        ? [{ productId: env.POLAR_PRO_PRODUCT_ID, slug: "pro" }]
        : [],
      successUrl: `${appOrigin}/account?upgraded=1`,
      authenticatedUsersOnly: true,
    });
    const portalPlugin = portal();

    if (env.POLAR_WEBHOOK_SECRET) {
      const webhooksPlugin = webhooks({
        secret: env.POLAR_WEBHOOK_SECRET,
        onSubscriptionActive: async (payload) => {
          await syncPolarSubscription(db, payload.data);
        },
        onSubscriptionUpdated: async (payload) => {
          await syncPolarSubscription(db, payload.data);
        },
        onSubscriptionCanceled: async (payload) => {
          await syncPolarSubscription(db, payload.data);
        },
        onSubscriptionRevoked: async (payload) => {
          await syncPolarSubscription(db, payload.data);
        },
      });
      plugins.push(
        polar({
          client: polarClient,
          createCustomerOnSignUp: true,
          use: [checkoutPlugin, portalPlugin, webhooksPlugin],
        }),
      );
    } else {
      plugins.push(
        polar({
          client: polarClient,
          createCustomerOnSignUp: true,
          use: [checkoutPlugin, portalPlugin],
        }),
      );
    }
  }

  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema,
    }),
    baseURL,
    basePath: "/api/auth",
    secret: env.BETTER_AUTH_SECRET || "dev-only-insecure-secret-change-in-production",
    trustedOrigins: [
      appOrigin,
      "https://mumb.sh",
      "https://www.mumb.sh",
      "http://localhost:4321",
      "http://127.0.0.1:4321",
    ],
    emailAndPassword: {
      enabled: true,
      autoSignIn: true,
      sendResetPassword: async ({ user, url }, request) => {
        const prefs = await getUserPreferences(db, user.id).catch(() => null);
        const lang = resolveEmailLang(prefs?.uiLang, request?.headers.get("accept-language"));
        await sendResetPasswordEmail(env, { to: user.email, name: user.name, url, lang });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }, request) => {
        const prefs = await getUserPreferences(db, user.id).catch(() => null);
        const lang = resolveEmailLang(prefs?.uiLang, request?.headers.get("accept-language"));
        await sendVerificationEmail(env, { to: user.email, name: user.name, url, lang });
      },
    },
    socialProviders,
    // Persistent 30-day rolling sessions: auto-revalidates and slides expiration on return visits
    // for both email/password and OAuth (Google/GitHub).
    session: {
      expiresIn: 60 * 60 * 24 * 30, // 30 days
      updateAge: 60 * 60 * 24, // extend session every 24h of activity
      cookieCache: {
        enabled: true,
        maxAge: 60 * 5,
      },
    },
    databaseHooks: {
      session: {
        create: {
          after: async (createdSession) => {
            try {
              await recordUserActivity(db, {
                userId: createdSession.userId,
                event: "signin",
                source: "auth",
              });
            } catch {
              // telemetry must never break sign-in
            }
          },
        },
      },
    },
    advanced: {
      useSecureCookies: isProdMumb,
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        secure: isProdMumb,
        path: "/",
      },
      crossSubDomainCookies: isProdMumb
        ? {
            enabled: true,
            domain: ".mumb.sh",
          }
        : {
            enabled: false,
          },
    },
    plugins,
  });
}
