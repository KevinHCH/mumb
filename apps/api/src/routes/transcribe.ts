import type { Context } from "hono";
import { createAuth } from "../auth";
import { createDb } from "../db";
import type { ApiEnv } from "../env";
import { isAdminEmail, recordUserActivity } from "../lib/activity";
import { bytesToBase64, estimateAudioDurationSec, MAX_AUDIO_BYTES } from "../lib/audio";
import { cleanCloudTranscript, wantsCleanup, type CleanupStatus } from "../lib/cleanup";
import { getUserPreferences, parseVocabTerms } from "../lib/preferences";
import {
  getAnonDailyQuota,
  getUserMonthlyQuota,
  QUOTA_LIMITS,
  recordAnonUsage,
  recordUserUsage,
  type QuotaSnapshot,
} from "../lib/quota";
import {
  buildDemoPassCookie,
  createDemoPassToken,
  DEMO_PASS_COOKIE,
  hashIp,
  parseCookie,
  verifyDemoPassToken,
  verifyTurnstileToken,
} from "../lib/turnstile";

function sanitizeCloudTranscript(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const noiseOnly = [
    /^[¡!]?sub?scr[ií]bete[!.]*$/i,
    /^gracias por ver( el v[ií]deo)?[.!]*$/i,
    /^subt[ií]tulos realizados por.*$/i,
    /^thank you for watching[.!]*$/i,
    /^thanks for watching[.!]*$/i,
    /^\[(?:m[uú]sica|music|silencio|silence|applause|laughter)\]$/i,
    /^\((?:silencio|risas|m[uú]sica|music|laughter|applause)\)$/i,
  ];
  for (const re of noiseOnly) {
    if (re.test(trimmed)) return "";
  }
  return trimmed;
}

async function runWhisperFallback(
  env: ApiEnv,
  rawBuf: ArrayBuffer,
  language: string,
  vocabTerms: string[],
): Promise<{ text: string; language: string; provider: string }> {
  const base64Audio = bytesToBase64(new Uint8Array(rawBuf));
  const input: {
    audio: string;
    task: string;
    vad_filter: boolean;
    condition_on_previous_text: boolean;
    language?: string;
    initial_prompt?: string;
  } = {
    audio: base64Audio,
    task: "transcribe",
    vad_filter: false,
    condition_on_previous_text: false,
  };
  if (language === "es" || language === "en") {
    input.language = language;
  }
  if (vocabTerms.length > 0) {
    input.initial_prompt = vocabTerms.join(", ");
  }
  const res = await env.AI.run("@cf/openai/whisper-large-v3-turbo", input);
  return {
    text: sanitizeCloudTranscript(res.text ?? ""),
    language: res.transcription_info?.language ?? language,
    provider: "cf-whisper-large-v3-turbo",
  };
}

function detectDeviceFamily(ua: string | undefined): "ios" | "android" | "desktop" | "other" {
  if (!ua) return "other";
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  if (/Android/i.test(ua)) return "android";
  if (/Macintosh|Windows|Linux/i.test(ua)) return "desktop";
  return "other";
}

function logTranscribeMetric(metric: {
  tier: "anon" | "free" | "pro" | "comp";
  status: number;
  device: "ios" | "android" | "desktop" | "other";
  durationSec?: number;
  language?: string;
  provider?: string;
  fallbackUsed?: boolean;
  fallbackReason?: "empty" | "error";
  emptySpeech?: boolean;
  cleanupStatus?: CleanupStatus;
  cleanupMs?: number;
  latencyMs?: number;
  errorCode?: string;
}) {
  // Strictly technical telemetry for Cloudflare Workers Logs: never logs audio, transcript text, IPs, or user IDs.
  console.log(JSON.stringify({ event: "transcribe", ...metric }));
}

async function runCloudStt(
  env: ApiEnv,
  rawBuf: ArrayBuffer,
  contentType: string,
  language: string,
  vocabTerms: string[] = [],
): Promise<{
  text: string;
  language: string;
  provider: string;
  fallbackUsed: boolean;
  fallbackReason?: "empty" | "error";
}> {
  const buildNovaInput = (withKeyterms: boolean) => {
    const novaInput: {
      audio: { body: ReadableStream; contentType: string };
      smart_format: boolean;
      punctuate: boolean;
      language?: string;
      keyterm?: string;
    } = {
      audio: {
        body: new Response(rawBuf).body!,
        contentType: contentType || "audio/wav",
      },
      smart_format: true,
      punctuate: true,
      language: language === "es" || language === "en" ? language : "multi",
    };
    if (withKeyterms && vocabTerms.length > 0) {
      novaInput.keyterm = vocabTerms.slice(0, 15).join(",");
    }
    return novaInput;
  };

  try {
    let novaRes;
    if (vocabTerms.length > 0) {
      try {
        novaRes = await env.AI.run("@cf/deepgram/nova-3", buildNovaInput(true));
      } catch {
        // Retry Nova-3 without keyterm if the model rejects keyterm on a specific language.
        novaRes = await env.AI.run("@cf/deepgram/nova-3", buildNovaInput(false));
      }
    } else {
      novaRes = await env.AI.run("@cf/deepgram/nova-3", buildNovaInput(false));
    }
    const text = sanitizeCloudTranscript(
      novaRes.results?.channels?.[0]?.alternatives?.[0]?.transcript ?? "",
    );
    if (text) {
      return {
        text,
        language: language === "auto" ? "multi" : language,
        provider: "cf-deepgram-nova-3",
        fallbackUsed: false,
      };
    }
    // Deepgram Nova-3 sometimes returns an empty transcript on soft/whispered clips.
    // Fall back to Whisper Large v3 Turbo (with vad_filter: false) before giving up.
    const fb = await runWhisperFallback(env, rawBuf, language, vocabTerms);
    return { ...fb, fallbackUsed: true, fallbackReason: "empty" };
  } catch {
    const fb = await runWhisperFallback(env, rawBuf, language, vocabTerms);
    return { ...fb, fallbackUsed: true, fallbackReason: "error" };
  }
}

export async function handleTranscribe(c: Context<{ Bindings: ApiEnv }>): Promise<Response> {
  const env = c.env;
  const ip = c.req.header("cf-connecting-ip") ?? "unknown";
  const device = detectDeviceFamily(c.req.header("user-agent"));

  if (env.TRANSCRIBE_LIMITER) {
    const { success } = await env.TRANSCRIBE_LIMITER.limit({ key: `tr:${ip}` });
    if (!success) {
      return c.json(
        {
          code: "rate_limited",
          error: "Too many requests. Wait a moment or pair your computer for unlimited local Whisper.",
        },
        429,
      );
    }
  }

  const incoming = await c.req.formData().catch(() => null);
  if (!incoming) {
    return c.json({ code: "bad_request", error: "Expected multipart form data." }, 400);
  }

  const file = incoming.get("file");
  if (!file || !(file instanceof File)) {
    return c.json({ code: "missing_audio", error: "Missing audio file." }, 400);
  }
  if (file.size === 0) {
    return c.json({ code: "empty_audio", error: "Empty audio file." }, 400);
  }
  if (file.size > MAX_AUDIO_BYTES) {
    return c.json({ code: "file_too_large", error: "Audio clip too large (max 4 MB)." }, 413);
  }

  const language = String(incoming.get("language") ?? "auto");
  const turnstileToken = String(incoming.get("turnstileToken") ?? c.req.header("x-turnstile-token") ?? "");
  const rawBuf = await file.arrayBuffer();
  const durationSec = estimateAudioDurationSec(rawBuf);

  const db = createDb(env.DB);
  const auth = createAuth(env);
  const authSession = await auth.api.getSession({ headers: c.req.raw.headers }).catch(() => null);

  let ipHash: string | null = null;
  let preQuota: QuotaSnapshot;
  let demoVerified = false;
  let demoPassCookieHeader: string | null = null;
  const userIsAdmin = authSession?.user
    ? isAdminEmail(authSession.user.email, env.ADMIN_EMAILS)
    : false;

  if (authSession?.user) {
    preQuota = await getUserMonthlyQuota(db, authSession.user.id, { isAdmin: userIsAdmin });
    if (durationSec > preQuota.maxClipSec) {
      return c.json(
        {
          code: "clip_too_long",
          error: `Audio clip exceeds ${preQuota.maxClipSec} s limit for your plan.`,
          quota: preQuota,
        },
        413,
      );
    }
    if (!preQuota.unlimited && preQuota.remaining <= 0) {
      return c.json(
        {
          code: "quota_exceeded",
          error:
            preQuota.tier === "free"
              ? "Monthly free cloud limit reached. Upgrade to Pro or pair your computer for unlimited local Whisper."
              : "Monthly cloud quota reached. Pair your computer for unlimited local Whisper.",
          quota: preQuota,
        },
        402,
      );
    }
  } else {
    const salt = env.BETTER_AUTH_SECRET || "mumb-dev-salt";
    ipHash = await hashIp(ip, salt);
    const cookieToken = parseCookie(c.req.header("cookie"), DEMO_PASS_COOKIE);
    const hasValidDemoPass = await verifyDemoPassToken(cookieToken, ipHash, salt);

    // Anonymous demo path: enforce Turnstile once (then issue a signed 12h HttpOnly demo cookie)
    // + daily per-IP quota in D1.
    if (env.TURNSTILE_SECRET_KEY) {
      if (hasValidDemoPass) {
        demoVerified = true;
      } else {
        const check = await verifyTurnstileToken({
          secretKey: env.TURNSTILE_SECRET_KEY,
          token: turnstileToken,
          remoteIp: ip,
        });
        if (!check.ok) {
          return c.json(
            {
              code: turnstileToken ? "turnstile_failed" : "turnstile_required",
              error: "Please complete the human verification challenge or sign in to continue.",
              errorCodes: check.errorCodes,
            },
            403,
          );
        }
        demoVerified = true;
        const passToken = await createDemoPassToken(ipHash, salt);
        const isProdMumb = (env.BETTER_AUTH_URL || "https://api.mumb.sh").includes("mumb.sh");
        demoPassCookieHeader = buildDemoPassCookie(passToken, { isProdMumb });
      }
    }

    if (durationSec > QUOTA_LIMITS.anon.maxClipSec) {
      return c.json(
        {
          code: "clip_too_long",
          error: `Demo clips are limited to ${QUOTA_LIMITS.anon.maxClipSec} s. Sign in for longer recordings.`,
        },
        413,
      );
    }

    preQuota = await getAnonDailyQuota(db, ipHash);
    if (preQuota.remaining <= 0) {
      return c.json(
        {
          code: "demo_limit_reached",
          error: "Daily demo limit reached (5/day). Sign in for a free account or pair your computer.",
          quota: preQuota,
        },
        429,
      );
    }
  }

  const t0 = Date.now();
  try {
    const prefs = authSession?.user
      ? await getUserPreferences(db, authSession.user.id).catch(() => null)
      : null;
    const vocabTerms = prefs?.customVocab ? parseVocabTerms(prefs.customVocab) : [];
    const cleanupEnabled = wantsCleanup(incoming.get("cleanup"), prefs?.aiCleanup);
    const stt = await runCloudStt(env, rawBuf, file.type || "audio/wav", language, vocabTerms);
    const cleanupStart = Date.now();
    const cleanup = await cleanCloudTranscript(env.AI, stt.text, cleanupEnabled);
    const cleanupMs = Date.now() - cleanupStart;
    let updatedQuota: QuotaSnapshot = preQuota;
    // Never burn quota when STT detects no speech.
    if (stt.text.length > 0) {
      if (authSession?.user) {
        await recordUserUsage(db, {
          userId: authSession.user.id,
          durationSec,
          provider: stt.provider,
        });
        await recordUserActivity(db, {
          userId: authSession.user.id,
          event: "transcribe",
          source: "app",
        }).catch(() => {});
        updatedQuota = await getUserMonthlyQuota(db, authSession.user.id, { isAdmin: userIsAdmin });
      } else {
        updatedQuota = await recordAnonUsage(db, {
          ipHash: ipHash!,
          durationSec,
        });
      }
    }

    const latencyMs = Date.now() - t0;
    logTranscribeMetric({
      tier: updatedQuota.tier,
      status: 200,
      device,
      durationSec,
      language: stt.language,
      provider: stt.provider,
      fallbackUsed: stt.fallbackUsed,
      fallbackReason: stt.fallbackReason,
      emptySpeech: stt.text.length === 0,
      cleanupStatus: cleanup.status,
      cleanupMs,
      latencyMs,
    });

    const res = c.json({
      text: cleanup.text,
      rawTranscript: cleanup.status === "changed" ? stt.text : undefined,
      cleanupStatus: cleanup.status,
      cleanupMs,
      language: stt.language,
      durationSec,
      latencyMs,
      provider: stt.provider,
      quota: updatedQuota,
      demoVerified: authSession?.user ? undefined : demoVerified,
    });
    if (demoPassCookieHeader) {
      res.headers.append("set-cookie", demoPassCookieHeader);
    }
    return res;
  } catch (err) {
    logTranscribeMetric({
      tier: preQuota.tier,
      status: 502,
      device,
      durationSec,
      language,
      latencyMs: Date.now() - t0,
      errorCode: "stt_upstream_error",
    });
    const res = c.json(
      {
        code: "stt_upstream_error",
        error: `Cloud transcription failed: ${(err as Error).message}`,
        demoVerified: authSession?.user ? undefined : demoVerified,
      },
      502,
    );
    if (demoPassCookieHeader) {
      res.headers.append("set-cookie", demoPassCookieHeader);
    }
    return res;
  }
}
