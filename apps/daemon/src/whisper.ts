import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Subprocess } from "bun";
import { SUBVOX_DIR } from "./state";

export const DEFAULT_MODEL_PATH = join(SUBVOX_DIR, "models", "ggml-large-v3-turbo-q5_0.bin");
const WHISPER_PORT = Number(process.env.SUBVOX_WHISPER_PORT ?? 8766);

export interface WhisperResult {
  text: string;
  rawText: string;
  latencyMs: number;
}

/**
 * Deterministic filter that strips common Whisper hallucinations on whispered/quiet audio:
 * - Non-Latin script bursts (CJK, Hangul, Kana, Cyrillic, Arabic, Thai) from laughs/breaths in auto-lang mode
 * - Unvoiced breath/consonant mashes like "hrhrhr", "shshsh", "hfhfhf"
 * - Classic YouTube subtitle hallucinations on silence ("¡Suscríbete!", "Gracias por ver", "[Música]")
 */
export function sanitizeWhisperTranscript(raw: string): string {
  let s = raw
    // Bracketed / parenthesized non-speech tags
    .replace(/\[[^\]]{1,40}\]/g, " ")
    .replace(/\((?:silencio|risas|música|music|laughter|applause|sighs?|breaths?)\)/gi, " ")
    // Non-Latin scripts hallucinated on sighs/laughs
    .replace(/[\u3000-\u9FFF\uAC00-\uD7AF\u0400-\u04FF\u0600-\u06FF\u0E00-\u0E7F\uF900-\uFAFF]+/g, " ")
    // Repeated unvoiced consonant mashes (e.g. hrhrhr, khkhkh, shshsh, hhhhh)
    .replace(/\b(?:([bcdfghjklmnpqrstvwxyz])\1{3,}|([bcdfghjklmnpqrstvwxyz]{1,2})\2{2,})\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Strip common Whisper silence hallucinations when they are the entire utterance
  const hallucinationPatterns = [
    /^[¡!]?sub?scr[ií]bete[!.]*$/i,
    /^gracias por ver( el v[ií]deo)?[.!]*$/i,
    /^subt[ií]tulos realizados por.*$/i,
    /^thank you for watching[.!]*$/i,
    /^thanks for watching[.!]*$/i,
    /^you$/i,
    /^[.\s,!¡?¿…-]+$/,
  ];
  for (const re of hallucinationPatterns) {
    if (re.test(s)) return "";
  }

  // Clean stray leading/trailing punctuation left after stripping non-Latin fragments
  s = s.replace(/^[,;:\-–—\s]+/, "").replace(/\s+([,.;!?])/g, "$1").trim();
  return s;
}

/**
 * Manages a warm local `whisper-server` (whisper.cpp + Metal GPU) on 127.0.0.1.
 */
export class WhisperEngine {
  private proc: Subprocess | null = null;
  private ready = false;
  private modelPath: string;
  private port: number;
  private prompt: string;

  constructor(opts?: { modelPath?: string; port?: number; prompt?: string }) {
    this.modelPath = opts?.modelPath ?? process.env.SUBVOX_MODEL ?? DEFAULT_MODEL_PATH;
    this.port = opts?.port ?? WHISPER_PORT;
    this.prompt =
      opts?.prompt ??
      "Subvox, Gemini CLI, Claude Code, Codex, TypeScript, Rust, Bun, Git, GitHub, API, WebSocket, Docker, Kubernetes.";
  }

  get isReady(): boolean {
    return this.ready;
  }

  private findBinary(): string | null {
    const candidates = [
      process.env.SUBVOX_WHISPER_BIN,
      "whisper-server",
      "/opt/homebrew/bin/whisper-server",
      "/usr/local/bin/whisper-server",
    ].filter(Boolean) as string[];

    for (const bin of candidates) {
      const check = Bun.spawnSync(["which", bin]);
      if (check.exitCode === 0) return check.stdout.toString().trim();
      if (existsSync(bin)) return bin;
    }
    return null;
  }

  async start(): Promise<boolean> {
    const bin = this.findBinary();
    if (!bin) {
      console.log("⚠️  whisper-server no encontrado (instala con: brew install whisper-cpp)");
      return false;
    }
    if (!existsSync(this.modelPath)) {
      console.log(`⚠️  Modelo Whisper no encontrado en ${this.modelPath}`);
      return false;
    }

    console.log(`🧠 Cargando whisper.cpp (Metal) en RAM: ${this.modelPath}...`);
    this.proc = Bun.spawn(
      [
        bin,
        "-m",
        this.modelPath,
        "--host",
        "127.0.0.1",
        "--port",
        String(this.port),
        "-t",
        "8",
        "-bs",
        "5", // 5-beam search improves recall on soft whispered phrases
        "-sns", // Suppress non-speech tokens (laughs, breaths, sighs)
        "--no-timestamps",
        "--no-speech-thold",
        "0.92",
        "--logprob-thold",
        "-1.5",
        "--entropy-thold",
        "2.2",
        "--prompt",
        this.prompt,
      ],
      {
        stdout: "ignore",
        stderr: "ignore",
      },
    );

    const deadline = Date.now() + 20_000;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`http://127.0.0.1:${this.port}/`);
        if (res.ok || res.status === 404 || res.status === 200) {
          this.ready = true;
          console.log(`✅ whisper-server (Metal, beam=5, -sns) listo en 127.0.0.1:${this.port}`);
          return true;
        }
      } catch {
        // still booting
      }
      await Bun.sleep(200);
    }

    console.log("⚠️  whisper-server tardó demasiado en arrancar.");
    this.stop();
    return false;
  }

  async transcribeWav(
    wavBytes: Uint8Array,
    language: "auto" | "es" | "en" = "auto",
  ): Promise<WhisperResult> {
    if (!this.ready) {
      throw new Error("Whisper engine not ready");
    }
    const t0 = performance.now();
    const form = new FormData();
    form.append("file", new Blob([wavBytes as BlobPart], { type: "audio/wav" }), "whisper.wav");
    form.append("response_format", "json");
    form.append("temperature", "0.0");
    form.append("language", language);

    const res = await fetch(`http://127.0.0.1:${this.port}/inference`, {
      method: "POST",
      body: form,
    });
    if (!res.ok) {
      throw new Error(`whisper-server HTTP ${res.status}: ${await res.text()}`);
    }
    const json = (await res.json()) as { text?: string };
    const rawText = (json.text ?? "").trim();
    const text = sanitizeWhisperTranscript(rawText);
    return {
      text,
      rawText,
      latencyMs: Math.round(performance.now() - t0),
    };
  }

  stop(): void {
    this.ready = false;
    if (this.proc) {
      try {
        this.proc.kill();
      } catch {
        // ignore
      }
      this.proc = null;
    }
  }
}
