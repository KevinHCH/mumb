import { dlopen, FFIType } from "bun:ffi";

const K_VK_ANSI_V = 9;
const K_VK_RETURN = 36;
const K_CG_EVENT_FLAG_MASK_COMMAND = 0x00100000n;
const K_CG_HID_EVENT_TAP = 0;

interface MacNativePasteApi {
  isTrusted(): boolean;
  postKey(keyCode: number, flags?: bigint): boolean;
}

let cachedNativeApi: MacNativePasteApi | null | undefined;

function getMacNativePasteApi(): MacNativePasteApi | null {
  if (cachedNativeApi !== undefined) return cachedNativeApi;
  if (process.platform !== "darwin") {
    cachedNativeApi = null;
    return null;
  }
  try {
    const appServices = dlopen(
      "/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices",
      {
        AXIsProcessTrusted: { args: [], returns: FFIType.bool },
      },
    );
    const cg = dlopen("/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics", {
      CGEventCreateKeyboardEvent: {
        args: [FFIType.ptr, FFIType.u16, FFIType.bool],
        returns: FFIType.ptr,
      },
      CGEventSetFlags: {
        args: [FFIType.ptr, FFIType.u64],
        returns: FFIType.void,
      },
      CGEventPost: {
        args: [FFIType.u32, FFIType.ptr],
        returns: FFIType.void,
      },
      CFRelease: {
        args: [FFIType.ptr],
        returns: FFIType.void,
      },
    });

    cachedNativeApi = {
      isTrusted() {
        return Boolean(appServices.symbols.AXIsProcessTrusted());
      },
      postKey(keyCode: number, flags = 0n) {
        const down = cg.symbols.CGEventCreateKeyboardEvent(null, keyCode, true);
        const up = cg.symbols.CGEventCreateKeyboardEvent(null, keyCode, false);
        if (!down || !up) {
          if (down) cg.symbols.CFRelease(down);
          if (up) cg.symbols.CFRelease(up);
          return false;
        }
        cg.symbols.CGEventSetFlags(down, flags);
        cg.symbols.CGEventSetFlags(up, flags);
        cg.symbols.CGEventPost(K_CG_HID_EVENT_TAP, down);
        cg.symbols.CGEventPost(K_CG_HID_EVENT_TAP, up);
        cg.symbols.CFRelease(down);
        cg.symbols.CFRelease(up);
        return true;
      },
    };
    return cachedNativeApi;
  } catch {
    cachedNativeApi = null;
    return null;
  }
}

/**
 * Clipboard-safe text injection at the active macOS cursor.
 * Uses native CoreGraphics CGEventPost inside Bun when Accessibility trust is granted
 * (works reliably under launchd without osascript/System Events Automation prompts),
 * falling back to osascript when run inside a trusted Terminal.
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

  const restoreClipboard = () => {
    if (prevClipboard !== null) {
      setTimeout(() => {
        Bun.spawnSync(["pbcopy"], { stdin: prevClipboard });
      }, 220);
    }
  };

  // 3a. Fast native CoreGraphics paste when Bun itself has Accessibility trust (launchd-safe)
  const native = getMacNativePasteApi();
  if (native?.isTrusted()) {
    const pasted = native.postKey(K_VK_ANSI_V, K_CG_EVENT_FLAG_MASK_COMMAND);
    if (pasted) {
      if (opts.autoEnter) {
        await Bun.sleep(60);
        native.postKey(K_VK_RETURN, 0n);
      }
      restoreClipboard();
      return { ok: true };
    }
  }

  // 3b. Fallback: osascript via System Events (for interactive Terminal sessions where Terminal is trusted)
  const script = opts.autoEnter
    ? 'tell application "System Events" to keystroke "v" using command down\ndelay 0.06\ntell application "System Events" to key code 36'
    : 'tell application "System Events" to keystroke "v" using command down';

  const pasteProc = Bun.spawnSync(["osascript", "-e", script]);
  restoreClipboard();

  if (pasteProc.exitCode !== 0) {
    const stderr = pasteProc.stderr.toString().trim();
    return {
      ok: false,
      error:
        stderr.includes("not allowed") || stderr.includes("1002")
          ? "macOS Accessibility permission required (System Settings -> Privacy & Security -> Accessibility -> enable bun or your terminal)"
          : stderr || "osascript paste failed",
    };
  }

  return { ok: true };
}
