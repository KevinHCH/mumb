import { defineConfig } from "astro/config";

export default defineConfig({
  output: "static",
  vite: {
    optimizeDeps: {
      include: ["@mumb/protocol"],
    },
  },
});
