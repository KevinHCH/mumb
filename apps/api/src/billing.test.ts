import { describe, expect, test } from "bun:test";
import type { AppDb } from "./db";
import type { ApiEnv } from "./env";
import {
  billingEnabled,
  extractPolarSubscriptionEvent,
  syncPolarSubscription,
  verifyPolarWebhookSignature,
} from "./lib/billing";
import { getUserPlan, QUOTA_LIMITS } from "./lib/quota";
import app from "./worker";

const live = {
  BETTER_AUTH_URL: "https://api.mumb.sh",
  BETTER_AUTH_SECRET: "test-secret-for-billing-tests-only-1234567",
  POLAR_SERVER: "production",
  POLAR_ACCESS_TOKEN: "test-token",
  POLAR_PRO_PRODUCT_ID: "pro-product",
  POLAR_WEBHOOK_SECRET: "test-secret",
  DB: {},
} as unknown as ApiEnv;

function testDatabase() {
  let row: Record<string, unknown> | undefined;
  return {
    query: { subscription: { findFirst: async () => row } },
    insert: () => ({
      values: (value: Record<string, unknown>) => ({
        onConflictDoUpdate: async () => { row = value; },
      }),
    }),
  } as unknown as AppDb;
}

const subscription = {
  id: "sub-1",
  productId: "pro-product",
  customer: { externalId: "demo-user" },
  status: "active",
};

describe("Pro checkout", () => {
  test("requires all three credentials and keeps sandbox sales off the public site", async () => {
    expect(billingEnabled(live)).toBe(true);
    for (const key of ["POLAR_ACCESS_TOKEN", "POLAR_PRO_PRODUCT_ID", "POLAR_WEBHOOK_SECRET"]) {
      expect(billingEnabled({ ...live, [key]: "" })).toBe(false);
    }
    const sandbox = { ...live, POLAR_SERVER: "sandbox" };
    expect(billingEnabled(sandbox)).toBe(false);
    expect(billingEnabled({ ...sandbox, BETTER_AUTH_URL: "http://localhost:8787" })).toBe(true);
    const res = await app.request("/api/auth/checkout", { method: "POST" }, sandbox);
    expect(res.status).toBe(503);
  });

  test("an anonymous visitor must log in before starting checkout", async () => {
    const res = await app.request("/api/auth/checkout", { method: "POST" }, live);
    expect(res.status).toBe(401);
  });

  test("only the correct subscription changes access, including on repeated events", async () => {
    const db = testDatabase();
    const id = "demo-user";
    expect((await syncPolarSubscription(db, subscription, "other-product")).synced).toBe(false);
    expect(await getUserPlan(db, id)).toBe("free");
    for (let count = 0; count < 2; count++) {
      await syncPolarSubscription(db, subscription, "pro-product");
      expect(await getUserPlan(db, id)).toBe("pro");
    }
    expect(QUOTA_LIMITS.pro.monthlySeconds).toBe(10 * 3600);
    expect(QUOTA_LIMITS.pro.maxClipSec).toBe(120);
    const revoked = { ...subscription, status: "revoked" };
    await syncPolarSubscription(db, { ...revoked, id: "old-sub" }, "pro-product");
    expect(await getUserPlan(db, id)).toBe("pro");
    await syncPolarSubscription(db, revoked, "pro-product");
    expect(await getUserPlan(db, id)).toBe("free");
  });

  test("verifies both Standard Webhooks whsec_ base64 secrets and legacy UTF-8 secrets", async () => {
    const rawKeyBytes = new Uint8Array(32);
    for (let i = 0; i < 32; i++) rawKeyBytes[i] = i + 1;
    const keyB64 = Buffer.from(rawKeyBytes).toString("base64");
    const whsecSecret = `whsec_${keyB64}`;
    const legacySecret = "polar_whs_legacy_secret_value";

    const sign = async (keyBytes: Uint8Array, id: string, ts: string, body: string) => {
      const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${ts}.${body}`));
      return `v1,${Buffer.from(sig).toString("base64")}`;
    };

    const nowSec = 1797180000;
    const rawBody = JSON.stringify({
      type: "subscription.active",
      data: {
        id: "sub-2",
        status: "active",
        product_id: "pro-product",
        current_period_end: "2027-01-13T00:00:00Z",
        customer: { id: "cust-1", external_id: "demo-user", email: "qa@example.com" },
      },
    });

    const whsecSig = await sign(rawKeyBytes, "msg_1", String(nowSec), rawBody);
    expect(
      (
        await verifyPolarWebhookSignature({
          rawBody,
          headers: { webhookId: "msg_1", webhookTimestamp: String(nowSec), webhookSignature: whsecSig },
          secret: whsecSecret,
          nowSec,
        })
      ).ok,
    ).toBe(true);

    const legacySig = await sign(new TextEncoder().encode(legacySecret), "msg_2", String(nowSec), rawBody);
    expect(
      (
        await verifyPolarWebhookSignature({
          rawBody,
          headers: { webhookId: "msg_2", webhookTimestamp: String(nowSec), webhookSignature: legacySig },
          secret: legacySecret,
          nowSec,
        })
      ).ok,
    ).toBe(true);

    expect(
      (
        await verifyPolarWebhookSignature({
          rawBody,
          headers: { webhookId: "msg_1", webhookTimestamp: String(nowSec), webhookSignature: whsecSig },
          secret: "whsec_AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
          nowSec,
        })
      ).ok,
    ).toBe(false);

    expect(
      (
        await verifyPolarWebhookSignature({
          rawBody,
          headers: { webhookId: "msg_1", webhookTimestamp: String(nowSec - 1000), webhookSignature: whsecSig },
          secret: whsecSecret,
          nowSec,
        })
      ).ok,
    ).toBe(false);

    const extracted = extractPolarSubscriptionEvent(JSON.parse(rawBody));
    expect(extracted.type).toBe("subscription.active");
    expect(extracted.data?.productId).toBe("pro-product");
    expect(extracted.data?.customer?.externalId).toBe("demo-user");
  });
});
