#!/usr/bin/env bash
set -euo pipefail

# Mumb installer — https://mumb.sh
# Usage:
#   curl -fsSL https://mumb.sh/install.sh | bash
#   curl -fsSL https://mumb.sh/install.sh | bash -s -- --cloud
#   curl -fsSL https://mumb.sh/install.sh | bash -s -- --with-cleanup
#   curl -fsSL https://mumb.sh/install.sh | bash -s -- --no-model

MUMB_HOME="${MUMB_HOME:-$HOME/.mumb}"
MUMB_BIN_DIR="$MUMB_HOME/bin"
MUMB_MODELS_DIR="$MUMB_HOME/models"
MUMB_BUNDLE_URL="${MUMB_BUNDLE_URL:-https://mumb.sh/downloads/mumb-daemon.mjs}"
WHISPER_MODEL_NAME="ggml-large-v3-turbo-q5_0.bin"
WHISPER_MODEL_URL="https://huggingface.co/ggerganov/whisper.cpp/resolve/main/${WHISPER_MODEL_NAME}"
CLEANUP_MODEL_NAME="qwen2.5-1.5b-instruct-q4_k_m.gguf"
CLEANUP_MODEL_URL="https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/${CLEANUP_MODEL_NAME}"

WITH_CLEANUP=0
SKIP_MODEL=0
CLOUD_ONLY=0

for arg in "$@"; do
  case "$arg" in
    --cloud) CLOUD_ONLY=1; SKIP_MODEL=1 ;;
    --with-cleanup) WITH_CLEANUP=1 ;;
    --no-model) SKIP_MODEL=1 ;;
    -h|--help)
      echo "Mumb installer"
      echo "  --cloud          Lightweight cursor-paste daemon only (skips whisper.cpp & models, ~50 MB RAM)"
      echo "  --with-cleanup   Also install llama.cpp + Qwen2.5-1.5B local AI cleanup (~1 GB)"
      echo "  --no-model       Skip downloading the Whisper model"
      exit 0
      ;;
  esac
done

info() { printf "\033[1;37m▸ %s\033[0m\n" "$1"; }
ok()   { printf "\033[0;32m✓ %s\033[0m\n" "$1"; }
warn() { printf "\033[0;33m! %s\033[0m\n" "$1"; }
fail() { printf "\033[0;31m✗ %s\033[0m\n" "$1" >&2; exit 1; }

OS="$(uname -s)"
ARCH="$(uname -m)"
if [[ "$OS" != "Darwin" && "$OS" != "Linux" ]]; then
  fail "Unsupported OS: $OS (Mumb currently supports macOS and Linux)."
fi

info "Installing Mumb ($OS / $ARCH)"
mkdir -p "$MUMB_BIN_DIR" "$MUMB_MODELS_DIR"

# 1. Ensure Bun is installed
if ! command -v bun >/dev/null 2>&1; then
  if [[ -x "$HOME/.bun/bin/bun" ]]; then
    export PATH="$HOME/.bun/bin:$PATH"
  else
    info "Installing Bun runtime..."
    curl -fsSL https://bun.sh/install | bash
    export PATH="$HOME/.bun/bin:$PATH"
  fi
fi
BUN_BIN="$(command -v bun || echo "$HOME/.bun/bin/bun")"
[[ -x "$BUN_BIN" ]] || fail "Bun installation succeeded but 'bun' binary was not found."
ok "Bun ready ($($BUN_BIN --version))"

# 2. Ensure whisper-server (whisper.cpp) is installed (skipped in --cloud mode)
if [[ "$CLOUD_ONLY" -eq 0 ]]; then
  if ! command -v whisper-server >/dev/null 2>&1; then
    if [[ "$OS" == "Darwin" ]]; then
      if command -v brew >/dev/null 2>&1; then
        info "Installing whisper-cpp via Homebrew..."
        brew install whisper-cpp
      else
        warn "Homebrew not found. Install whisper-cpp manually (https://brew.sh -> brew install whisper-cpp) for local transcription."
      fi
    else
      warn "whisper-server not found in PATH. Build/install whisper.cpp so Mumb can run local transcription."
    fi
  fi
  if command -v whisper-server >/dev/null 2>&1; then
    ok "whisper-server ready ($(command -v whisper-server))"
  fi
fi

# 3. Download Whisper quantized model (~574 MB, resumable)
WHISPER_MODEL_PATH="$MUMB_MODELS_DIR/$WHISPER_MODEL_NAME"
if [[ "$SKIP_MODEL" -eq 0 ]]; then
  if [[ -s "$WHISPER_MODEL_PATH" ]]; then
    ok "Whisper model already present ($WHISPER_MODEL_NAME)"
  else
    info "Downloading $WHISPER_MODEL_NAME (~574 MB, one-time)..."
    curl -fL -C - --progress-bar "$WHISPER_MODEL_URL" -o "${WHISPER_MODEL_PATH}.part"
    mv "${WHISPER_MODEL_PATH}.part" "$WHISPER_MODEL_PATH"
    ok "Whisper model saved to $WHISPER_MODEL_PATH"
  fi
fi

# 4. Optional local AI cleanup (llama.cpp + Qwen2.5-1.5B)
if [[ "$WITH_CLEANUP" -eq 1 ]]; then
  if ! command -v llama-server >/dev/null 2>&1 && [[ "$OS" == "Darwin" ]] && command -v brew >/dev/null 2>&1; then
    info "Installing llama.cpp via Homebrew..."
    brew install llama.cpp
  fi
  CLEANUP_MODEL_PATH="$MUMB_MODELS_DIR/$CLEANUP_MODEL_NAME"
  if [[ ! -s "$CLEANUP_MODEL_PATH" ]]; then
    info "Downloading $CLEANUP_MODEL_NAME (~1.0 GB, one-time)..."
    curl -fL -C - --progress-bar "$CLEANUP_MODEL_URL" -o "${CLEANUP_MODEL_PATH}.part"
    mv "${CLEANUP_MODEL_PATH}.part" "$CLEANUP_MODEL_PATH"
  fi
  ok "Local AI cleanup model ready"
fi

# 5. Download standalone Mumb daemon bundle
BUNDLE_PATH="$MUMB_BIN_DIR/mumb-daemon.mjs"
info "Downloading Mumb daemon..."
curl -fsSL "$MUMB_BUNDLE_URL" -o "${BUNDLE_PATH}.tmp"
mv "${BUNDLE_PATH}.tmp" "$BUNDLE_PATH"
ok "Mumb daemon installed ($BUNDLE_PATH)"

# 6. Install 'mumb' CLI wrapper on PATH
WRAPPER_DIR="$HOME/.local/bin"
mkdir -p "$WRAPPER_DIR"
WRAPPER_PATH="$WRAPPER_DIR/mumb"

cat > "$WRAPPER_PATH" <<EOF
#!/usr/bin/env bash
set -euo pipefail
BUN_BIN="\$(command -v bun || echo "$BUN_BIN")"
exec "\$BUN_BIN" "$BUNDLE_PATH" "\$@"
EOF
chmod +x "$WRAPPER_PATH"

# Also symlink into Homebrew or /usr/local/bin when writable so 'mumb' works in any new shell immediately
LINKED_BIN=""
if [[ "${MUMB_NO_SYSTEM_LINK:-0}" != "1" ]]; then
  for candidate in /opt/homebrew/bin /usr/local/bin; do
    if [[ -d "$candidate" && -w "$candidate" ]]; then
      ln -sf "$WRAPPER_PATH" "$candidate/mumb"
      LINKED_BIN="$candidate/mumb"
      break
    fi
  done
fi

echo ""
ok "Mumb is installed!"
if [[ -n "$LINKED_BIN" ]]; then
  echo "  CLI:      $LINKED_BIN"
else
  echo "  CLI:      $WRAPPER_PATH"
  if [[ ":$PATH:" != *":$WRAPPER_DIR:"* ]]; then
    warn "Add ~/.local/bin to your PATH:"
    echo "  export PATH=\"\$HOME/.local/bin:\$PATH\""
  fi
fi
echo ""
echo "Next steps:"
if [[ "$CLOUD_ONLY" -eq 1 ]]; then
  echo "  1. Run:  mumb --cloud   (or 'mumb service install --cloud' for background mode)"
  echo "  2. Scan the QR code with your phone (opens https://mumb.sh/app)"
else
  echo "  1. Run:  mumb           (or 'mumb --cloud' for zero-RAM Cloud STT + cursor paste)"
  echo "  2. Scan the QR code with your phone (opens https://mumb.sh/app)"
fi
if [[ "$OS" == "Darwin" ]]; then
  echo "  3. On macOS, grant Accessibility access to your Terminal when prompted so Mumb can paste at your cursor."
  if [[ "$CLOUD_ONLY" -eq 1 ]]; then
    echo "  4. Background service: 'mumb service install --cloud' (and 'mumb pair' anytime for a fresh QR)."
  else
    echo "  4. Optional: run 'mumb service install' to keep Mumb running silently in the background."
  fi
fi
echo ""
