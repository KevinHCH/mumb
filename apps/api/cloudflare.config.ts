import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/worker.ts" with { type: "cf-worker" };

// Only this build-time config runs in Node. Worker types intentionally omit Node globals.
declare const process: { env: { POLAR_SERVER?: string } };

export default defineConfig({
  worker: {
    name: "mumb-api",
    entrypoint,
    compatibilityDate: "2026-04-01",
    compatibilityFlags: ["nodejs_compat"],
    domains: ["api.mumb.sh"],
    observability: {
      enabled: true,
    },
    env: {
      DB: bindings.d1({ id: "93f3474b-bfac-4869-ae86-67d8da07952e", name: "mumb-db" }),
      AI: bindings.ai({ dev: { remote: true } }),
      EMAIL: bindings.sendEmail(),
      TRANSCRIBE_LIMITER: bindings.rateLimit({
        namespace: "1002",
        simple: { limit: 12, period: 60 },
      }),
      AUTH_LIMITER: bindings.rateLimit({
        namespace: "1003",
        simple: { limit: 20, period: 60 },
      }),
      APP_ORIGIN: bindings.text("https://mumb.sh"),
      BETTER_AUTH_URL: bindings.text("https://api.mumb.sh"),
      EMAIL_FROM: bindings.text("auth@mumb.sh"),
      POLAR_SERVER: bindings.text(process.env.POLAR_SERVER === "production" ? "production" : "sandbox"),
      // Required runtime secrets:
      BETTER_AUTH_SECRET: bindings.secret(),
      TURNSTILE_SECRET_KEY: bindings.secret(),
      // Optional secrets (set via `cf workers secrets update --worker mumb-api --type secret_text <NAME> --text ...`):
      // POLAR_ACCESS_TOKEN, POLAR_WEBHOOK_SECRET, POLAR_PRO_PRODUCT_ID,
      // GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
    },
  },
});
