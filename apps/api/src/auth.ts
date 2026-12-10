import { checkout, polar, portal, webhooks } from "@polar-sh/better-auth";
import { Polar } from "@polar-sh/sdk";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createDb, schema } from "./db";
import type { ApiEnv } from "./env";
import { syncPolarSubscription } from "./lib/billing";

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
    },
    socialProviders,
    advanced: {
      useSecureCookies: isProdMumb,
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
