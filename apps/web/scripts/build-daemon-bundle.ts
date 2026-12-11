/**
 * Builds the standalone self-contained Mumb daemon bundle (`apps/web/dist/downloads/mumb-daemon.mjs`)
 * so `curl -fsSL https://mumb.sh/install.sh | bash` can install and run Mumb in seconds without
 * needing git clone, npm publish, or workspace dependencies.
 *
 * Runs after `build-daemon-page.ts` during `apps/web` build.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const webRoot = resolve(import.meta.dir, "..");
const repoRoot = resolve(webRoot, "../..");
const mobileRoot = resolve(repoRoot, "apps/mobile");
const daemonEntry = resolve(repoRoot, "apps/daemon/src/index.ts");
const outDir = resolve(webRoot, "dist/downloads");
const outFile = resolve(outDir, "mumb-daemon.mjs");

// 1. Build browser client JS to embed for offline LAN fallback
const clientBuild = await Bun.build({
  entrypoints: [resolve(mobileRoot, "src/client.ts")],
  root: mobileRoot,
  target: "browser",
  minify: true,
});
if (!clientBuild.success) {
  throw new Error(
    `Failed to build embedded mobile client:\n${clientBuild.logs.map((l) => l.message).join("\n")}`,
  );
}
const embeddedClientJs = await clientBuild.outputs[0]!.text();
const embeddedHtml = readFileSync(resolve(mobileRoot, "index.html"), "utf8");

// 2. Build self-contained Bun daemon bundle with embedded mobile assets
const daemonBuild = await Bun.build({
  entrypoints: [daemonEntry],
  target: "bun",
  format: "esm",
  minify: true,
  define: {
    __MUMB_EMBEDDED_HTML__: JSON.stringify(embeddedHtml),
    __MUMB_EMBEDDED_CLIENT_JS__: JSON.stringify(embeddedClientJs),
  },
});
if (!daemonBuild.success) {
  throw new Error(
    `Failed to build standalone daemon bundle:\n${daemonBuild.logs.map((l) => l.message).join("\n")}`,
  );
}

const bundleText = await daemonBuild.outputs[0]!.text();
mkdirSync(outDir, { recursive: true });
writeFileSync(outFile, bundleText, "utf8");
console.log(`daemon bundle: wrote ${outFile} (${Math.round(bundleText.length / 1024)} KB)`);
