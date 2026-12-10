import { defineConfig } from "astro/config";

export default defineConfig({
  output: "static",
  vite: {
    optimizeDeps: {
      include: ["@mumb/protocol"],
    },
    build: {
      // Keep classic max-width media queries so older iOS Safari still gets the phone layout.
      cssTarget: ["chrome100", "safari15", "firefox100"],
    },
  },
});
