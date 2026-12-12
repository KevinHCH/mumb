# Mumb

**Speak without being heard.** Whisper into your phone and the text lands at your cursor.

Mumb is a local-first, end-to-end encrypted whisper dictation bridge that turns your phone into a private near-field microphone for your computer. Your Bluetooth earbuds stay in stereo music mode (never dropping to call mode or triggering ENC noise gates), while a lightweight background daemon decrypts your whisper, runs a whisper-tuned DSP chain + local `whisper.cpp` (Metal), and pastes the text straight at your active cursor.

- **Website:** [mumb.sh](https://mumb.sh)
- **Phone App & Cloud Demo:** [mumb.sh/app](https://mumb.sh/app)
- **LLM Reference:** [mumb.sh/llms.txt](https://mumb.sh/llms.txt)

---

## Quick Install (macOS / Linux)

```bash
curl -fsSL https://mumb.sh/install.sh | bash && mumb
```

What the installer does:
1. Installs [Bun](https://bun.sh) if it is not already on your machine.
2. Installs `whisper-cpp` via Homebrew on macOS (providing `whisper-server`).
3. Downloads the quantized `ggml-large-v3-turbo-q5_0.bin` model (~574 MB, resumable) into `~/.mumb/models/`.
4. Downloads the standalone Mumb daemon bundle from `https://mumb.sh/downloads/mumb-daemon.mjs` and puts `mumb` on your `PATH`.

Optional installer flags:
- `--with-cleanup` — also installs `llama.cpp` + `Qwen2.5-1.5B` (~1 GB) for optional local AI filler-word cleanup.
- `--no-model` — skips downloading the Whisper model.

```bash
# Example with local AI cleanup included:
curl -fsSL https://mumb.sh/install.sh | bash -s -- --with-cleanup
```

> **macOS note:** On first paste, grant Accessibility permission to your terminal (or Bun if running via `mumb service install`) in **System Settings -> Privacy & Security -> Accessibility** so Mumb can inject `Cmd+V` at your active cursor.

---

## Why Mumb

1. **Bluetooth earbuds kill whispers:** AirPods, Nothing Ear, and other TWS earbuds switch to narrowband HFP call mode (ruining music playback) and run aggressive ENC noise gates that cut quiet speech.
2. **Working in public is awkward:** Speaking aloud to coding agents (Claude Code, Codex, Gemini CLI) or chat apps in a café or shared office isn't private or comfortable.
3. **Desktop dictation apps get in the way:** Full desktop apps clutter your Dock and `Cmd+Tab` and still depend on noisy laptop or Bluetooth microphones.

Mumb separates **listening** from **whispering**: your earbuds keep playing stereo music while your phone's MEMS mic, held 2–5 cm from your mouth like a voice note, captures crisp whispers.

### Measured Whisper Signal-to-Noise Ratio

| Setup | Measured SNR |
| --- | --- |
| Bluetooth TWS earbuds (HFP call mode, ENC gate) | Gated (`-120 dB`) |
| 3.5 mm inline mic | `1.4 dB` |
| MacBook Pro built-in mic array | `17.8 dB` |
| **Phone MEMS mic + Mumb whisper DSP** | **`29.9 dB`** (`+3.2 dB` from DSP alone) |

---

## How It Works

```text
[Phone: mumb.sh/app]
   │  Hold to whisper (or double-tap hands-free) at ~3 cm
   │  Raw mic audio (browser noise-suppression & AGC disabled)
   ▼
[End-to-End Encrypted Transport (ECDH P-256 + AES-256-GCM)]
   ├── Direct LAN / Hotspot / Tailscale (<20 ms)
   └── Zero-Knowledge WebSocket Relay (wss://relay.mumb.sh/ws)
   ▼
[Mumb Local Daemon (no Dock icon, no Cmd+Tab)]
   1. Decrypt audio locally
   2. Whisper DSP: 180 Hz 4th-order HPF + 1.2–5.5 kHz presence lift + RMS lift & soft limiter
   3. Local STT: whisper.cpp (Metal, warm whisper-large-v3-turbo in RAM, ~0.3 s)
   4. Optional local cleanup: Qwen2.5-1.5B (Metal) with anti-hallucination guardrails
   5. Inject at active cursor (saves & restores clipboard; optional Auto Enter)
   ▼
[Any Active App]
   Terminal (Claude Code, Codex, Gemini CLI), VS Code, Slack, browser...
```

### Everyday Flow

1. Run `mumb` on your computer (or `mumb service install` to keep it running silently on macOS login).
2. Scan the terminal QR code with your phone to exchange ECDH P-256 keys once.
3. Hold the circle and whisper (or double-tap to lock hands-free). Release, and the text lands at your cursor.

---

## CLI Reference

```bash
mumb                     # Start daemon (prints pairing QR on first run)
mumb start               # Same as 'mumb'
mumb pair                # Start daemon and display a fresh pairing QR
mumb service install     # Install & start macOS background service (launchd)
mumb service restart     # Restart the macOS background service
mumb service status      # Check whether the background service is running
mumb service uninstall   # Stop and remove the macOS background service
mumb restart             # Shorthand for 'mumb service restart'
mumb logs                # Show recent daemon logs (~/.mumb/daemon.log)
mumb update              # Update daemon bundle from mumb.sh (auto-restarts service)
mumb version             # Print version (-v, -V, --version)
mumb help                # Show CLI usage (-h, --help)
```

Runtime options:
- `--pair` — print a fresh pairing QR immediately.
- `--lan-only` — disable relay and use the local LAN URL only.
- `--no-relay` — disable `wss://relay.mumb.sh/ws` (LAN WebSocket only).
- `--no-paste` — transcribe without injecting `Cmd+V` at the cursor.
- `--no-whisper` — start without spawning `whisper-server`.
- `--no-cleanup` — start without spawning `llama-server`.

---

## Cloud Demo & Plans

You can also try Mumb directly in any mobile or desktop browser at [mumb.sh/app](https://mumb.sh/app) without installing the daemon:

- **Local daemon:** Free & unlimited forever (runs on your own machine).
- **Anonymous cloud demo:** 5 dictations per IP per UTC day in the browser, up to 30 seconds each. Silence costs no quota.
- **Free account:** 5 min/month of cloud dictation, synced preferences, and custom vocabulary.
- **Pro ($7/mo):** 10 hours/month of cloud dictation across devices, up to 2 minutes per recording.

Cloud dictation uses Deepgram Nova-3 on Cloudflare Workers AI, with Whisper Large v3 Turbo as a fallback. With **AI cleanup** enabled, Gemma 4 edits the transcript for punctuation, capitalization, accents and filler sounds. The app shows the original below any changed text. If cleanup times out, fails or changes the words beyond those edits, the original is returned. Each clip counts once.

For `POST /api/transcribe`, send the multipart field `cleanup` as `true` or `false` to override the saved preference for that clip. Cleanup defaults to on. The response includes `cleanupStatus`, `cleanupMs` and, when changed, `rawTranscript`. Paired local dictation keeps using the optional local Qwen model.

---

## Architecture & Monorepo

| Path | Description |
| --- | --- |
| `apps/daemon` | Local background daemon (`whisper.cpp` Metal, optional `llama.cpp` cleanup, clipboard-safe cursor paste, QR pairing, macOS `launchd` service) |
| `apps/mobile` | Shared phone web client (`client.ts`, `i18n.ts`, `theme.ts`) used by both `mumb.sh/app` and the local daemon |
| `apps/web` | Astro static site (`mumb.sh`), `install.sh`, `llms.txt`, and standalone daemon bundler (`mumb-daemon.mjs`) |
| `apps/relay` | Zero-knowledge Cloudflare Durable Objects WebSocket relay (`relay.mumb.sh`) |
| `apps/api` | Cloudflare Workers API (`api.mumb.sh`): D1 + Drizzle, Better Auth, Polar.sh billing, Turnstile demo pass, Workers AI STT |
| `packages/protocol` | Shared ECDH P-256 / AES-256-GCM E2EE helpers, wire message types, and pure-TS Whisper DSP |

### Local Development

Astro requires Node 24 (`.nvmrc`).

```bash
fnm use            # or: nvm use
bun install
bun test           # run E2EE, DSP, daemon, and API tests
bun run daemon     # run local daemon from source
bun run web:dev    # run Astro site locally
```

For the cloud API, sign in with `cf auth login` and run `bun run api:dev`. The [Workers AI binding](https://developers.cloudflare.com/workers-ai/configuration/bindings/) runs inference on Cloudflare even during development. Test clips and enabled cleanup requests use the account's Workers AI quota. The automated tests use simulated responses.

---

## Deploy (CI/CD)

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) tests, builds, and deploys to Cloudflare using `cf`:

| Event | What runs |
| --- | --- |
| Pull request | `bun test`, build, and dry-run deploy (no secrets needed) |
| Push to `main` | `bun test`, build, and deploy changed apps |
| Manual dispatch | Deploys all apps |

Path-scoped deploy jobs:
- **Web (`mumb-web`, `mumb.sh`):** `apps/web/**`, `apps/mobile/**`, `apps/daemon/**`, `packages/protocol/**` (also builds `apps/mobile/index.html` and `dist/downloads/mumb-daemon.mjs`).
- **Relay (`mumb-relay`, `relay.mumb.sh`):** `apps/relay/**`, `packages/protocol/**`.
- **API (`mumb-api`, `api.mumb.sh`):** `apps/api/**`.

### Manual Deploy

```bash
fnm use
bun install

# Web (builds site, regenerates apps/mobile/index.html and dist/downloads/mumb-daemon.mjs)
cd apps/web && bun run build && bunx cf deploy ./dist

# Relay
cd apps/relay && bunx cf build && bunx cf deploy --prebuilt

# API
cd apps/api && bunx cf build && bunx cf deploy --prebuilt
```

### Cloudflare Secrets & Setup (`mumb-api`)

1. Add `CLOUDFLARE_API_TOKEN` (Edit Cloudflare Workers template scoped to your account + `mumb.sh` zone) and `CLOUDFLARE_ACCOUNT_ID` as GitHub repository secrets.
2. Create and migrate D1 (`mumb-db`) using `apps/api/drizzle/0000_common_deathstrike.sql`.
3. Configure Worker secrets on `mumb-api`:
   - `BETTER_AUTH_SECRET` (required for sessions, salted IP hashing, and signed demo pass cookies)
   - `TURNSTILE_SECRET_KEY` (protects anonymous demo & email signup)
   - Optional Polar.sh billing: `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET`, `POLAR_PRO_PRODUCT_ID` (webhook URL: `https://api.mumb.sh/api/auth/polar/webhooks`)
   - Optional OAuth: `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
4. Optional public variable for `apps/web`: `PUBLIC_TURNSTILE_SITE_KEY`.

### Enable Pro subscriptions

1. In Polar production, check that the active Pro product is a recurring USD 7 monthly subscription. Use the product ID, not a price ID. [Polar keeps production and sandbox data separate](https://polar.sh/docs/integrate/sandbox).
2. Register `https://api.mumb.sh/api/auth/polar/webhooks` for `subscription.created`, `subscription.active`, `subscription.updated`, `subscription.canceled` and `subscription.revoked`. Set the production values of `POLAR_ACCESS_TOKEN`, `POLAR_PRO_PRODUCT_ID` and `POLAR_WEBHOOK_SECRET` on the API Worker.
3. Set the GitHub Actions repository variable `POLAR_SERVER` to `production` for the API build. For a manual build use `POLAR_SERVER=production bun run api:build`. The default is sandbox. The public app hides checkout in sandbox. A local sandbox needs a loopback `BETTER_AUTH_URL` and the three corresponding sandbox values.
4. After deploying the API and web app, check that `/api/me` reports `features.proCheckout` and that the checkout shows the expected price. Verify a subscription event changes the account plan to Pro. Returning to `/account?upgraded=1` alone cannot grant access.
