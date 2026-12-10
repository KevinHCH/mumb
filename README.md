# Mumb

**Whisper into your phone. Text lands at your cursor.**

Mumb is a local-first whisper dictation bridge that turns your phone into a private, near-field microphone for your Mac, PC, or remote server—without interrupting your music on Bluetooth earbuds and without cluttering your Dock or `Cmd+Tab`.

---

## The Problem

1. **Bluetooth earbuds ruin whisper dictation:** AirPods, Nothing Ear, and other TWS earbuds switch to low-bitrate HFP call mode (killing music quality) and run aggressive ENC noise gates that chop or mute quiet whispers.
2. **Working in public is awkward:** Speaking aloud to coding agents (Gemini CLI, Claude Code, Codex Desktop) or apps in a café or shared office isn't comfortable or private.
3. **Desktop dictation apps clutter your workflow:** Running full desktop apps keeps icons in `Cmd+Tab` and still relies on noisy laptop or Bluetooth mics.

## How Mumb Works

Mumb separates **listening** from **whispering**:

- Your earbuds (AirPods, Nothing Ear, Sony, etc.) stay on clean A2DP stereo for music.
- Your phone—which already has studio-grade digital MEMS microphones—becomes a discreet **Push-to-Whisper** mic held 2–5 cm from your mouth (the same natural gesture as sending a voice note).
- A lightweight background daemon on your computer decrypts the audio, runs a whisper-tuned DSP chain + local `whisper.cpp` (Metal), and pastes the text directly at your active cursor.

```
[Phone: Push-to-Whisper]
   │  Hold & whisper at 3 cm (high SNR even in cafés)
   │  Raw mic audio (browser/OS noise-suppression disabled)
   ▼
[Encrypted Transport (X25519 + ChaCha20-Poly1305)]
   ├── Direct LAN / Hotspot / Tailscale (<20 ms)
   └── Blind E2EE WebSocket Relay (works on isolated café Wi-Fi / 4G, zero open ports)
   ▼
[Mumb Daemon (invisible background service, zero Dock / Cmd+Tab)]
   1. Decrypt audio locally
   2. Whisper DSP: 180 Hz high-pass + 1.2–5.5 kHz presence lift + soft compression
   3. Local STT: whisper.cpp (Metal, warm whisper-large-v3-turbo in RAM, ~0.3 s)
   4. Inject at active cursor (saves & restores clipboard; optional auto-Enter)
   ▼
[Any Active App or Remote Session]
   Terminal (Gemini CLI, Claude Code), Codex Desktop, VS Code, Slack, browser...
```

---

## Core User Flow

1. **Install & start the daemon** on your Mac/Linux/Windows machine (runs silently in the background).
2. **Pair once via QR (`mumb pair`):** scan the terminal QR code from your phone to exchange E2EE keys and bind the device. Pair multiple hosts (laptop, home PC, remote server).
3. **Whisper anywhere:**
   - **🎙️ Hold to Dictate:** transcribes and pastes at your active cursor so you can review.
   - **🚀 Hold to Dictate + Send:** transcribes, pastes, and hits `Enter` automatically—ideal for driving CLI agents without touching the keyboard.

---

## Planned Architecture & Tech Stack

- **Daemon:** Lightweight native service (no Dock icon, no `Cmd+Tab`), managing pairing keys, transport, DSP, local inference, and cursor injection.
- **Whisper DSP:** Custom low-latency signal conditioning built specifically for unvoiced/whispered speech (high-pass rumble removal, consonant formant boost, soft limiter, relaxed Whisper speech thresholds).
- **Local Inference:** `whisper.cpp` with Metal acceleration on Apple Silicon (`whisper-large-v3-turbo` quantized, kept warm in RAM for sub-second latency) + custom technical vocabulary prompts.
- **Transport & Pairing:** QR-based X25519 key exchange, direct local network connection with automatic fallback to a zero-knowledge E2EE WebSocket relay (inspired by Paseo's daemon/relay model).
- **Mobile Client:**
  - *Phase 1:* Lightweight PWA (works immediately on iOS & Android without App Store friction, raw mic capture).
  - *Phase 2:* Native mobile app with hardware volume-button / Action Button push-to-whisper and multi-host switching.

---

## Roadmap

- [x] Research silent speech (River / OpenEarable 2.0) & benchmark real-world whisper hardware (Nothing Ear BT vs 3.5 mm jack vs MEMS array)
- [x] Validate local Whisper DSP chain on Apple Silicon (`+3.2 dB` SNR gain, accurate Spanish whisper transcription)
- [x] **Phase 1 — MVP:** Local daemon + QR pairing + LAN/Cloudflare E2EE relay + hosted Astro PWA (`mumb.sh/app`) + safe macOS clipboard-preserving paste & auto-Enter
- [x] **Phase 2 — Cleanup & History:** `whisper.cpp` beam search (`-bs 5`, `-sns`), anti-hallucination filter, local `Qwen2.5-1.5B` Metal cleanup with guardrails, local history log (`~/.mumb/history.jsonl`)
- [ ] **Phase 3 — Native Mobile & Multi-Host:** Native iOS/Android client (hardware button push-to-whisper), switch between paired machines/servers, optional DIY BLE push-to-whisper clip/ring support
- [ ] **Nice to Have — Managed Cloud STT:** Optional Cloudflare Workers AI (`@cf/openai/whisper-large-v3-turbo` via `bindings.ai()`, ~$0.03/hr + 10k free daily Neurons) for zero-download Pro mode on older laptops
