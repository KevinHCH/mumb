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
      // Optional secrets for managed Pro Cloud transcription (set with `cf workers secrets`)
      GROQ_API_KEY: bindings.secret(),
      MUMB_PRO_TOKEN: bindings.secret(),
    },
  },
});
