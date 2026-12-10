/**
 * Clipboard-safe text injection at the active macOS cursor (inspired by Hex).
 * Preserves user's previous clipboard contents and optionally presses Enter.
 */
export async function pasteAtCursor(
  text: string,
  opts: { autoEnter?: boolean } = {},
): Promise<{ ok: boolean; error?: string }> {
  if (process.platform !== "darwin") {
    return { ok: false, error: "Cursor paste currently implemented for macOS only" };
  }

  // 1. Save previous clipboard text
  const prevProc = Bun.spawnSync(["pbpaste"]);
  const prevClipboard = prevProc.exitCode === 0 ? prevProc.stdout : null;

  // 2. Write new text to clipboard
  const copyProc = Bun.spawnSync(["pbcopy"], {
    stdin: new TextEncoder().encode(text),
  });
  if (copyProc.exitCode !== 0) {
    return { ok: false, error: "Failed to write clipboard via pbcopy" };
  }

  // 3. Inject Cmd+V (+ optional Return) via System Events
  const script = opts.autoEnter
    ? 'tell application "System Events" to keystroke "v" using command down\ndelay 0.06\ntell application "System Events" to key code 36'
    : 'tell application "System Events" to keystroke "v" using command down';

  const pasteProc = Bun.spawnSync(["osascript", "-e", script]);

  // 4. Restore previous clipboard after target app settles
  if (prevClipboard !== null) {
    setTimeout(() => {
      Bun.spawnSync(["pbcopy"], { stdin: prevClipboard });
    }, 180);
  }

  if (pasteProc.exitCode !== 0) {
    const stderr = pasteProc.stderr.toString().trim();
    return {
      ok: false,
      error: stderr.includes("not allowed") || stderr.includes("1002")
        ? "macOS Accessibility permission required (System Settings -> Privacy & Security -> Accessibility -> enable your terminal)"
        : stderr || "osascript paste failed",
    };
  }

  return { ok: true };
}
