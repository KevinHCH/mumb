import { describe, expect, test } from "bun:test";
import { isAllowedOrigin } from "./auth";
import { isAdminEmail } from "./lib/activity";
import { bytesToBase64, estimateAudioDurationSec } from "./lib/audio";
import { canonicalizeEmail, domainHasMx, isDisposableEmail } from "./lib/email-guard";
import { normalizePreferencesPatch, parseVocabTerms, resolveEmailLang } from "./lib/preferences";
import { currentUtcDay, currentUtcMonth, estimateProviderCostUsd, QUOTA_LIMITS } from "./lib/quota";
import {
  buildDemoPassCookie,
  createDemoPassToken,
  DEMO_PASS_COOKIE,
  hashIp,
  parseCookie,
  verifyDemoPassToken,
  verifyTurnstileToken,
} from "./lib/turnstile";

function makeWav(seconds: number, sampleRate = 16000): ArrayBuffer {
  const numSamples = Math.round(seconds * sampleRate);
  const dataBytes = numSamples * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buf);
  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataBytes, true);
  return buf;
}

describe("Mumb API audio helpers", () => {
  test("estimates WAV duration accurately from RIFF byteRate", () => {
    expect(estimateAudioDurationSec(makeWav(3.2, 16000))).toBe(4);
    expect(estimateAudioDurationSec(makeWav(10, 16000))).toBe(10);
    expect(estimateAudioDurationSec(new ArrayBuffer(12))).toBe(1);
  });

  test("encodes bytes to base64 without stack overflow on large buffers", () => {
    const big = new Uint8Array(128_000);
    big.fill(0x41);
    const b64 = bytesToBase64(big);
    expect(b64.length).toBeGreaterThan(170_000);
    expect(atob(b64.slice(0, 4))).toBe("AAA");
  });
});

describe("Mumb API Turnstile & privacy helpers", () => {
  test("rejects missing Turnstile token without hitting network", async () => {
    let called = false;
    const res = await verifyTurnstileToken({
      secretKey: "test-secret",
      token: "",
      fetchImpl: (async () => {
        called = true;
        return new Response("{}");
      }) as unknown as typeof fetch,
    });
    expect(called).toBe(false);
    expect(res.ok).toBe(false);
    expect(res.errorCodes).toContain("missing-input-response");
  });

  test("validates Turnstile token via siteverify", async () => {
    const res = await verifyTurnstileToken({
      secretKey: "test-secret",
      token: "valid-token",
      remoteIp: "203.0.113.10",
      fetchImpl: (async (url: string | URL | Request, init?: RequestInit) => {
        expect(String(url)).toContain("challenges.cloudflare.com/turnstile/v0/siteverify");
        expect(String(init?.body)).toContain("response=valid-token");
        expect(String(init?.body)).toContain("remoteip=203.0.113.10");
        return Response.json({ success: true });
      }) as unknown as typeof fetch,
    });
    expect(res.ok).toBe(true);
  });

  test("hashes IP deterministically with salt and never exposes raw IP", async () => {
    const h1 = await hashIp("203.0.113.10", "salt-a");
    const h2 = await hashIp("203.0.113.10", "salt-a");
    const h3 = await hashIp("203.0.113.10", "salt-b");
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1).not.toContain("203.0.113.10");
    expect(h1.length).toBe(64);
  });

  test("signs, verifies, and scopes Turnstile demo pass tokens", async () => {
    const ipHash = await hashIp("203.0.113.10", "salt-a");
    const otherIp = await hashIp("198.51.100.2", "salt-a");
    const token = await createDemoPassToken(ipHash, "secret-1", 600, 1000);

    expect(await verifyDemoPassToken(token, ipHash, "secret-1", 1200)).toBe(true);
    expect(await verifyDemoPassToken(token, ipHash, "secret-1", 1700)).toBe(false);
    expect(await verifyDemoPassToken(token, otherIp, "secret-1", 1200)).toBe(false);
    expect(await verifyDemoPassToken(token, ipHash, "wrong-secret", 1200)).toBe(false);
    expect(await verifyDemoPassToken(`${token}x`, ipHash, "secret-1", 1200)).toBe(false);

    const cookieHeader = `foo=bar; ${buildDemoPassCookie(token, { isProdMumb: true }).split(";")[0]}`;
    expect(parseCookie(cookieHeader, DEMO_PASS_COOKIE)).toBe(token);
  });
});

describe("Mumb API quota helpers", () => {
  test("formats UTC day and month keys cleanly", () => {
    const d = new Date("2026-12-10T20:55:00.000Z");
    expect(currentUtcDay(d)).toBe("2026-12-10");
    expect(currentUtcMonth(d)).toBe("2026-12");
    expect(QUOTA_LIMITS.anon.dailyRequests).toBe(5);
    expect(QUOTA_LIMITS.free.monthlySeconds).toBe(300);
    expect(QUOTA_LIMITS.pro.monthlySeconds).toBe(36000);
  });

  test("restricts CORS origins to mumb.sh and local dev", () => {
    expect(isAllowedOrigin("https://mumb.sh")).toBe(true);
    expect(isAllowedOrigin("https://www.mumb.sh")).toBe(true);
    expect(isAllowedOrigin("https://app.mumb.sh")).toBe(true);
    expect(isAllowedOrigin("http://localhost:4321")).toBe(true);
    expect(isAllowedOrigin("https://evil.example.com")).toBe(false);
    expect(isAllowedOrigin("https://mumb.sh.evil.com")).toBe(false);
    expect(isAllowedOrigin(null)).toBe(false);
  });
});

describe("Mumb API anti-abuse email guards", () => {
  test("canonicalizes Gmail dots, googlemail, and +alias tricks", () => {
    expect(canonicalizeEmail("K.e.v.i.n+test@gmail.com")).toBe("kevin@gmail.com");
    expect(canonicalizeEmail("k.evin+2@googlemail.com")).toBe("kevin@gmail.com");
    expect(canonicalizeEmail("alex+promo@proton.me")).toBe("alex@proton.me");
    expect(canonicalizeEmail("not-an-email")).toBeNull();
  });

  test("blocks known disposable email providers and subdomains", () => {
    expect(isDisposableEmail("foo@tempmail.org")).toBe(true);
    expect(isDisposableEmail("foo@tenmail.org")).toBe(true);
    expect(isDisposableEmail("foo@10minutemail.com")).toBe(true);
    expect(isDisposableEmail("foo@yopmail.com")).toBe(true);
    expect(isDisposableEmail("foo@sub.yopmail.com")).toBe(true);
    expect(isDisposableEmail("foo@guerrillamail.com")).toBe(true);
    expect(isDisposableEmail("real.user@gmail.com")).toBe(false);
    expect(isDisposableEmail("founder@mumb.sh")).toBe(false);
  });

  test("detects NXDOMAIN via DoH and accepts valid MX", async () => {
    const ok = await domainHasMx("gmail.com", (async () =>
      Response.json({ Status: 0, Answer: [{ data: "5 gmail-smtp-in.l.google.com." }] })) as unknown as typeof fetch);
    const bad = await domainHasMx("nope.invalid", (async () =>
      Response.json({ Status: 3 })) as unknown as typeof fetch);
    expect(ok).toBe(true);
    expect(bad).toBe(false);
  });

  test("parses ADMIN_EMAILS case-insensitively and estimates provider USD cost", () => {
    expect(isAdminEmail("Kevin@Mumb.sh", "other@x.com, kevin@mumb.sh")).toBe(true);
    expect(isAdminEmail("stranger@mumb.sh", "kevin@mumb.sh")).toBe(false);
    expect(isAdminEmail("kevin@mumb.sh", undefined)).toBe(false);
    expect(estimateProviderCostUsd("cf-deepgram-nova-3", 60)).toBeCloseTo(0.0052, 5);
    expect(estimateProviderCostUsd("cf-whisper-large-v3-turbo", 60)).toBeCloseTo(0.0005, 5);
  });
});

describe("Mumb API user preferences & vocab helpers", () => {
  test("parses, deduplicates, and caps custom vocabulary terms", () => {
    expect(parseVocabTerms("Mumb, Drizzle\nmumb; Polar ,  Cloudflare  ")).toEqual([
      "Mumb",
      "Drizzle",
      "Polar",
      "Cloudflare",
    ]);
    expect(parseVocabTerms("")).toEqual([]);
  });

  test("normalizes valid preference patches and ignores invalid values", () => {
    expect(
      normalizePreferencesPatch({
        uiLang: "es",
        dictationLang: "invalid",
        defaultOutput: "web",
        aiCleanup: false,
        autoEnter: true,
        customVocab: "Mumb,  Polar\nMumb",
      }),
    ).toEqual({
      uiLang: "es",
      defaultOutput: "web",
      aiCleanup: false,
      autoEnter: true,
      customVocab: "Mumb, Polar",
    });
  });

  test("resolves transactional email language from preference or Accept-Language", () => {
    expect(resolveEmailLang("es", "en-US,en;q=0.9")).toBe("es");
    expect(resolveEmailLang("en", "es-ES,es;q=0.9")).toBe("en");
    expect(resolveEmailLang("auto", "es-ES,es;q=0.9")).toBe("es");
    expect(resolveEmailLang("auto", "en-US,en;q=0.9")).toBe("en");
  });
});
