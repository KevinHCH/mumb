# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Developers who drive coding agents (Claude Code, Codex Desktop, Gemini CLI) and other apps by voice, often from cafés, shared offices, or home, with Bluetooth earbuds playing music. They want to dictate quietly, without speaking aloud, without their earbuds dropping to call quality, and without installing another desktop app with a Dock icon.

The web app (`/app`) is used on a phone held near the mouth, one thumb on a push-to-whisper button, usually in a public or shared space.

## Product Purpose

Mumb turns the phone into a private near-field whisper microphone for a computer. The phone captures raw audio, encrypts it end to end, and sends it to a small background daemon on the computer, which runs whisper-tuned DSP and local `whisper.cpp` (Metal) and pastes the text at the active cursor, optionally pressing Enter.

Success: a visitor understands the mechanism (phone mic, encrypted, text at the cursor) in seconds, runs the daemon, scans the QR, and dictates.

## Positioning

Mumb separates listening from whispering: earbuds stay on stereo music while the phone's MEMS mic, held about 3 cm from the mouth, does the capture. Whispers that Bluetooth ENC gates or laptop mics lose arrive with measured SNR, and the audio never leaves the user's own devices unencrypted.

## Operating Context

- Daemon: runs in the background on the computer (macOS first), no Dock or Cmd+Tab icon, prints a pairing QR in the terminal on first run or with `--pair`.
- Pairing: scan the QR, X25519 / P-256 key exchange, E2EE from then on. Transport is direct LAN, Tailscale, or a blind E2EE Cloudflare Workers relay.
- Phone: `/app` on mumb.sh, a web app (PWA style). Hold the button to record, release to send. Transcription language Auto / ES / EN. Toggles: AI cleanup (local Qwen2.5 1.5B) and auto Enter. Text field to send typed text to the cursor.
- Targets: terminals (Claude Code, Gemini CLI), Codex Desktop, VS Code, Slack, browsers.

## Capabilities and Constraints

- Built today: daemon, QR pairing, LAN and Cloudflare relay E2EE transport, hosted `/app`, clipboard-preserving paste with optional auto Enter, local whisper.cpp with beam search and anti-hallucination filter, optional local Qwen2.5 cleanup, local history log.
- Planned, not built: native iOS and Android app with hardware button push-to-whisper, multi-host switching, optional managed cloud STT (Cloudflare Workers AI). Pro is shown as planned, with no price.
- Interface languages: English and Spanish. The landing ships at `/` (EN) and `/es/` (ES). The app at `/app` picks EN or ES from the browser and lets the user switch. The QR pairing link always targets `/app#pair=...`, so the app stays a single route.
- Install entry point on the landing: a CLI command. The package name `mumb` is not yet published on npm; the command shown must be confirmed before launch.
- Stack: Astro static site deployed to Cloudflare (`mumb-web`, domain mumb.sh). The app's behavior lives in `apps/mobile/src/client.ts`, shared with the daemon-served page `apps/mobile/index.html`.

## Brand Commitments

- Name: Mumb, domain mumb.sh.
- User-stated constraints for the interface: clean, simple, no border radius anywhere, one coherent palette, fully responsive.
- Typeface: OpenMono (Anomaly's open source mono from opencode.ai, SIL OFL 1.1), chosen by the owner. Self-hosted with its license in `public/fonts/`.
- Colour: monochrome neutral greys, chosen by the owner. Colour appears only for live state (green connected, red recording). Light and dark themes follow the system, with a manual toggle.
- Copy: no em dashes, no filler or hype phrasing.

## Evidence on Hand

- Measured whisper SNR from real tests (`test_whisper.py` in the repo root): Bluetooth TWS earbuds (HFP / ENC) gated at -120 dB; 3.5 mm analog inline mic 1.4 dB SNR; MacBook Pro mic array 17.8 dB SNR; phone MEMS plus Mumb whisper DSP 29.9 dB SNR. Local DSP chain measured at +3.2 dB SNR gain.
- Pipeline facts: 180 Hz high-pass, 1.2 to 5.5 kHz presence lift, soft compression; whisper-large-v3-turbo kept warm, about 0.3 s.
- No testimonials, customers, user counts, or press exist. Do not invent them.

## Product Principles

1. Private by construction: audio is encrypted on the phone and only decrypted on the user's computer.
2. Invisible on the computer: no window, no Dock icon, text simply appears where the cursor is.
3. Show measurements, not adjectives: every claim about quality points to a number from a real test.
4. Planned is labeled planned: never present roadmap items as available.

## Accessibility & Inclusion

The app is used one-handed on a phone in public: large touch targets, readable at arm's length in daylight, status communicated in text and not by color alone, respects reduced motion.
