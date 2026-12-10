import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Subprocess } from "bun";
import { SUBVOX_DIR } from "./state";

export const DEFAULT_CLEANUP_MODEL_PATH = join(
  SUBVOX_DIR,
  "models",
  "qwen2.5-1.5b-instruct-q4_k_m.gguf",
);
const CLEANUP_PORT = Number(process.env.SUBVOX_CLEANUP_PORT ?? 8767);

const SYSTEM_PROMPT = `Eres un corrector de transcripción de dictado por voz.
Tu ÚNICA tarea es limpiar errores de dictado, muletillas, puntuación y nombres técnicos.
PROHIBIDO responder preguntas, dar soluciones o añadir información nueva.
Devuelve SOLO la frase limpiada en el mismo idioma.`;

const FEW_SHOT_MESSAGES = [
  { role: "user", content: "eh buenos dias estoy probando a ver si esto funciona" },
  { role: "assistant", content: "Buenos días, estoy probando a ver si esto funciona." },
  { role: "user", content: "como puedo hacer un pairing con websockets en clod code" },
  { role: "assistant", content: "¿Cómo puedo hacer un pairing con WebSockets en Claude Code?" },
  { role: "user", content: "not only that its very interesting what we can do" },
  { role: "assistant", content: "Not only that, it's very interesting what we can do." },
] as const;

export interface CleanupResult {
  text: string;
  changed: boolean;
  guarded: boolean;
  latencyMs: number;
}

function normalizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

/**
 * Hex-inspired safety guardrail: ensures the cleanup LLM never answers the prompt,
 * hallucinates extra sentences, or deletes half the dictation.
 */
export function applyCleanupGuardrail(input: string, candidate: string): {
  text: string;
  guarded: boolean;
} {
  let out = candidate.trim();
  if (
    (out.startsWith('"') && out.endsWith('"')) ||
    (out.startsWith("'") && out.endsWith("'"))
  ) {
    out = out.slice(1, -1).trim();
  }

  if (!out) return { text: input, guarded: true };

  // Reject conversational / assistant-style meta responses
  const assistantLeak =
    /^(claro|por supuesto|aquí tienes|sure|here is|certainly|como modelo|as an ai|lo siento|i'?m sorry|no puedo)/i;
  if (assistantLeak.test(out) && !assistantLeak.test(input)) {
    return { text: input, guarded: true };
  }

  // Reject drastic length drift on non-trivial utterances
  const inWords = normalizeWords(input);
  const outWords = normalizeWords(out);
  if (inWords.length >= 4) {
    const ratio = outWords.length / inWords.length;
    if (ratio > 1.4 || ratio < 0.5) {
      return { text: input, guarded: true };
    }
    // Token retention check: at least 50% of input words should survive cleanup
    const outSet = new Set(outWords);
    let kept = 0;
    for (const w of inWords) {
      if (outSet.has(w) || [...outSet].some((ow) => ow.startsWith(w.slice(0, 3)) && Math.abs(ow.length - w.length) <= 3)) {
        kept++;
      }
    }
    if (kept / inWords.length < 0.5) {
      return { text: input, guarded: true };
    }
  } else if (out.length > Math.max(input.length * 2.2, input.length + 25)) {
    return { text: input, guarded: true };
  }

  return { text: out, guarded: false };
}

/**
 * Manages a warm local `llama-server` (llama.cpp + Metal GPU) for fast (~150-300ms)
 * whisper transcript cleanup.
 */
export class CleanupEngine {
  private proc: Subprocess | null = null;
  private ready = false;
  private modelPath: string;
  private port: number;

  constructor(opts?: { modelPath?: string; port?: number }) {
    this.modelPath = opts?.modelPath ?? process.env.SUBVOX_CLEANUP_MODEL ?? DEFAULT_CLEANUP_MODEL_PATH;
    this.port = opts?.port ?? CLEANUP_PORT;
  }

  get isReady(): boolean {
    return this.ready;
  }

  private findBinary(): string | null {
    const candidates = [
      process.env.SUBVOX_LLAMA_BIN,
      "llama-server",
      "/opt/homebrew/bin/llama-server",
      "/usr/local/bin/llama-server",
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
      console.log("⚠️  llama-server no encontrado (limpieza IA desactivada)");
      return false;
    }
    if (!existsSync(this.modelPath)) {
      console.log(`⚠️  Modelo de limpieza IA no encontrado en ${this.modelPath}`);
      return false;
    }

    console.log(`✨ Cargando llama.cpp (Metal) para limpieza IA: ${this.modelPath}...`);
    this.proc = Bun.spawn(
      [
        bin,
        "-m",
        this.modelPath,
        "--host",
        "127.0.0.1",
        "--port",
        String(this.port),
        "-ngl",
        "99", // Full Metal GPU offload on Apple Silicon
        "-c",
        "1024",
        "--no-webui",
      ],
      {
        stdout: "ignore",
        stderr: "ignore",
      },
    );

    const deadline = Date.now() + 25_000;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`http://127.0.0.1:${this.port}/health`);
        if (res.ok) {
          this.ready = true;
          console.log(`✅ llama-server (Metal) caliente y listo en 127.0.0.1:${this.port}`);
          return true;
        }
      } catch {
        // still booting
      }
      await Bun.sleep(200);
    }

    console.log("⚠️  llama-server tardó demasiado en arrancar.");
    this.stop();
    return false;
  }

  async clean(transcript: string): Promise<CleanupResult> {
    const t0 = performance.now();
    if (!this.ready || !transcript.trim()) {
      return { text: transcript, changed: false, guarded: false, latencyMs: 0 };
    }

    const res = await fetch(`http://127.0.0.1:${this.port}/v1/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        temperature: 0.0,
        max_tokens: Math.min(256, Math.max(48, transcript.length * 2)),
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...FEW_SHOT_MESSAGES,
          { role: "user", content: transcript },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`llama-server HTTP ${res.status}: ${await res.text()}`);
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawOut = json.choices?.[0]?.message?.content ?? "";
    const stripped = rawOut.replace(/^<\/?dictado>/gi, "").replace(/<\/?dictado>$/gi, "").trim();
    const { text, guarded } = applyCleanupGuardrail(transcript, stripped);

    return {
      text,
      changed: text !== transcript,
      guarded,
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
