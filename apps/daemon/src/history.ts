import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { ensureSubvoxDir, SUBVOX_DIR } from "./state";

export interface HistoryEntry {
  ts: string;
  via: "LAN" | "RELAY";
  language: string;
  durationSec: number;
  snrDb: number;
  rawTranscript: string;
  sanitizedTranscript: string;
  finalTranscript: string;
  usedCleanup: boolean;
  cleanupGuarded: boolean;
  whisperMs: number;
  cleanupMs: number;
  autoEnter: boolean;
}

export const HISTORY_PATH = join(SUBVOX_DIR, "history.jsonl");

export function appendHistory(entry: HistoryEntry): void {
  ensureSubvoxDir();
  appendFileSync(HISTORY_PATH, `${JSON.stringify(entry)}\n`, { mode: 0o600 });
}
