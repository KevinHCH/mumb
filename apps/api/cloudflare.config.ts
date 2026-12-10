import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/worker.ts" with { type: "cf-worker" };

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
      DB: bindings.d1({ name: "mumb-db" }),
      AI: bindings.ai(),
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
      POLAR_SERVER: bindings.text("sandbox"),
      // Runtime secrets configured via `cf workers secrets put` or CI:
      BETTER_AUTH_SECRET: bindings.secret(),
      TURNSTILE_SECRET_KEY: bindings.secret(),
      POLAR_ACCESS_TOKEN: bindings.secret(),
      POLAR_WEBHOOK_SECRET: bindings.secret(),
      POLAR_PRO_PRODUCT_ID: bindings.secret(),
      GITHUB_CLIENT_ID: bindings.secret(),
      GITHUB_CLIENT_SECRET: bindings.secret(),
      GOOGLE_CLIENT_ID: bindings.secret(),
      GOOGLE_CLIENT_SECRET: bindings.secret(),
    },
  },
});
