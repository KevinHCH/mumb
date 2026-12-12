import { describe, expect, test } from "bun:test";
import type { AppDb } from "./db";
import type { ApiEnv } from "./env";
import { billingEnabled, syncPolarSubscription } from "./lib/billing";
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
});
