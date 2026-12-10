import { eq } from "drizzle-orm";
import { type AppDb, schema } from "../db";

export type UiLangPref = "auto" | "en" | "es";
export type DictationLangPref = "auto" | "en" | "es";
export type OutputPref = "cursor" | "web";

export interface UserPreferencesDto {
  uiLang: UiLangPref;
  dictationLang: DictationLangPref;
  defaultOutput: OutputPref;
  aiCleanup: boolean;
  autoEnter: boolean;
  customVocab: string;
}

export const DEFAULT_PREFERENCES: UserPreferencesDto = {
  uiLang: "auto",
  dictationLang: "auto",
  defaultOutput: "cursor",
  aiCleanup: true,
  autoEnter: false,
  customVocab: "",
};

export const MAX_VOCAB_TERMS = 25;
export const MAX_VOCAB_TERM_LEN = 40;
export const MAX_VOCAB_RAW_LEN = 500;

/**
 * Parse a comma/newline-separated custom vocabulary string into clean, deduplicated terms.
 */
export function parseVocabTerms(raw: string): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const terms: string[] = [];
  for (const part of raw.slice(0, MAX_VOCAB_RAW_LEN * 2).split(/[,\n;]+/)) {
    const clean = part.replace(/[\u0000-\u001f\u007f]/g, "").trim().replace(/\s+/g, " ");
    if (!clean || clean.length > MAX_VOCAB_TERM_LEN) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    terms.push(clean);
    if (terms.length >= MAX_VOCAB_TERMS) break;
  }
  return terms;
}

export function normalizeVocabString(raw: string): string {
  const joined = parseVocabTerms(raw).join(", ");
  return joined.slice(0, MAX_VOCAB_RAW_LEN);
}

export function normalizePreferencesPatch(
  input: Record<string, unknown>,
): Partial<UserPreferencesDto> {
  const patch: Partial<UserPreferencesDto> = {};
  if (input.uiLang === "auto" || input.uiLang === "en" || input.uiLang === "es") {
    patch.uiLang = input.uiLang;
  }
  if (input.dictationLang === "auto" || input.dictationLang === "en" || input.dictationLang === "es") {
    patch.dictationLang = input.dictationLang;
  }
  if (input.defaultOutput === "cursor" || input.defaultOutput === "web") {
    patch.defaultOutput = input.defaultOutput;
  }
  if (typeof input.aiCleanup === "boolean") {
    patch.aiCleanup = input.aiCleanup;
  }
  if (typeof input.autoEnter === "boolean") {
    patch.autoEnter = input.autoEnter;
  }
  if (typeof input.customVocab === "string") {
    patch.customVocab = normalizeVocabString(input.customVocab);
  }
  return patch;
}

export function resolveEmailLang(
  uiLang: UiLangPref | null | undefined,
  acceptLanguage?: string | null,
): "en" | "es" {
  if (uiLang === "es" || uiLang === "en") return uiLang;
  if (acceptLanguage && /\bes\b/i.test(acceptLanguage.split(",")[0] ?? "")) return "es";
  return "en";
}

export async function getUserPreferences(db: AppDb, userId: string): Promise<UserPreferencesDto> {
  const [row] = await db
    .select()
    .from(schema.userPreferences)
    .where(eq(schema.userPreferences.userId, userId))
    .limit(1);

  if (!row) return { ...DEFAULT_PREFERENCES };
  return {
    uiLang: row.uiLang,
    dictationLang: row.dictationLang,
    defaultOutput: row.defaultOutput,
    aiCleanup: row.aiCleanup,
    autoEnter: row.autoEnter,
    customVocab: row.customVocab,
  };
}

export async function upsertUserPreferences(
  db: AppDb,
  userId: string,
  patch: Partial<UserPreferencesDto>,
): Promise<UserPreferencesDto> {
  const existing = await getUserPreferences(db, userId);
  const next: UserPreferencesDto = {
    uiLang: patch.uiLang ?? existing.uiLang,
    dictationLang: patch.dictationLang ?? existing.dictationLang,
    defaultOutput: patch.defaultOutput ?? existing.defaultOutput,
    aiCleanup: patch.aiCleanup ?? existing.aiCleanup,
    autoEnter: patch.autoEnter ?? existing.autoEnter,
    customVocab: patch.customVocab ?? existing.customVocab,
  };
  const now = new Date();
  await db
    .insert(schema.userPreferences)
    .values({
      userId,
      ...next,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: schema.userPreferences.userId,
      set: {
        ...next,
        updatedAt: now,
      },
    });
  return next;
}
