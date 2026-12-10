import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "mumb-web",
    compatibilityDate: "2026-04-01",
    domains: ["mumb.sh"],
    observability: {
      enabled: true,
    },
  },
});
