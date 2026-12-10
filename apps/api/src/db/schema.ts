import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

// --- Better Auth core tables (SQLite / Cloudflare D1) ---

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
  image: text("image"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const session = sqliteTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = sqliteTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", { mode: "timestamp" }),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", { mode: "timestamp" }),
    scope: text("scope"),
    password: text("password"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = sqliteTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }),
    updatedAt: integer("updated_at", { mode: "timestamp" }),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

// --- Mumb Cloud Billing & Usage tables ---

export const subscription = sqliteTable("subscription", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  plan: text("plan", { enum: ["free", "pro", "comp"] }).notNull().default("free"),
  status: text("status", { enum: ["active", "trialing", "past_due", "canceled", "revoked"] })
    .notNull()
    .default("active"),
  polarCustomerId: text("polar_customer_id"),
  polarSubscriptionId: text("polar_subscription_id").unique(),
  polarProductId: text("polar_product_id"),
  currentPeriodEnd: integer("current_period_end", { mode: "timestamp" }),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const usageLedger = sqliteTable(
  "usage_ledger",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    month: text("month").notNull(), // YYYY-MM (UTC)
    durationSec: integer("duration_sec").notNull(),
    provider: text("provider").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [index("usage_ledger_user_month_idx").on(t.userId, t.month)],
);

export const anonQuota = sqliteTable(
  "anon_quota",
  {
    ipHash: text("ip_hash").notNull(), // SHA-256 hash; never stores raw IPs
    day: text("day").notNull(), // YYYY-MM-DD (UTC)
    requests: integer("requests").notNull().default(0),
    seconds: integer("seconds").notNull().default(0),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.ipHash, t.day] })],
);

export const signupGuard = sqliteTable("signup_guard", {
  canonicalEmailHash: text("canonical_email_hash").primaryKey(),
  userId: text("user_id"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const signupIpQuota = sqliteTable(
  "signup_ip_quota",
  {
    ipHash: text("ip_hash").notNull(),
    day: text("day").notNull(), // YYYY-MM-DD (UTC)
    count: integer("count").notNull().default(0),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.ipHash, t.day] })],
);

export const userPresence = sqliteTable("user_presence", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  lastLoginAt: integer("last_login_at", { mode: "timestamp" }),
  lastSeenAt: integer("last_seen_at", { mode: "timestamp" }).notNull(),
  visitCount: integer("visit_count").notNull().default(1),
  lastSource: text("last_source").notNull().default("app"),
});

export const userActivity = sqliteTable(
  "user_activity",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    event: text("event", { enum: ["signup", "signin", "visit", "transcribe"] }).notNull(),
    source: text("source").notNull().default("app"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [
    index("user_activity_user_idx").on(t.userId),
    index("user_activity_created_idx").on(t.createdAt),
  ],
);

export const userPreferences = sqliteTable("user_preferences", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  uiLang: text("ui_lang", { enum: ["auto", "en", "es"] }).notNull().default("auto"),
  dictationLang: text("dictation_lang", { enum: ["auto", "en", "es"] }).notNull().default("auto"),
  defaultOutput: text("default_output", { enum: ["cursor", "web"] }).notNull().default("cursor"),
  aiCleanup: integer("ai_cleanup", { mode: "boolean" }).notNull().default(true),
  autoEnter: integer("auto_enter", { mode: "boolean" }).notNull().default(false),
  customVocab: text("custom_vocab").notNull().default(""),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const schema = {
  user,
  session,
  account,
  verification,
  subscription,
  usageLedger,
  anonQuota,
  signupGuard,
  signupIpQuota,
  userPresence,
  userActivity,
  userPreferences,
};
