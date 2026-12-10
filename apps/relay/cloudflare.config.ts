import { bindings, defineConfig, exports } from "cf/config";
import * as entrypoint from "./src/worker.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "mumb-relay",
    entrypoint,
    compatibilityDate: "2026-04-01",
    compatibilityFlags: ["nodejs_compat"],
    domains: ["relay.mumb.sh"],
    observability: {
      enabled: true,
    },
    exports: {
      RelayRoom: exports.durableObject({ storage: "sqlite" }),
    },
    env: {
      AI: bindings.ai(),
      TRANSCRIBE_LIMITER: bindings.rateLimit({
        namespace: "1001",
        simple: { limit: 15, period: 60 },
      }),
    },
  },
});
