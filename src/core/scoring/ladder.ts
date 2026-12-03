// Teach-back re-queue ladder (scoring.md, SCR-09). Derived from the stored teach-backs; nothing is stored.

export const LADDER_DAYS = [1, 7, 30, 90] as const;
export type LadderStep = (typeof LADDER_DAYS)[number];
/** A score at or above this moves one step up; below it resets to step 1. */
export const LADDER_PASS = 0.6;
const DAY_MS = 86_400_000;

export interface TeachbackLite { timestamp: number; score: number; misconceptionHits: number }
export interface Ladder {
  /** null when the concept was never taught back. */
  step: LadderStep | null;
  /** Latest teach-back plus the step's days, in ms. */
  next: number | null;
  due: boolean;
  /** The latest teach-back ticked at least one misconception (SCR-10b). */
  misconception: boolean;
}

export function teachbackLadder(history: readonly TeachbackLite[], now: number): Ladder {
  if (history.length === 0) return { step: null, next: null, due: false, misconception: false };
  const sorted = [...history].sort((a, b) => a.timestamp - b.timestamp);
  let i = 0;
  sorted.forEach((t, n) => {
    if (n === 0) i = 0;
    else i = t.score >= LADDER_PASS ? Math.min(i + 1, LADDER_DAYS.length - 1) : 0;
  });
  const last = sorted[sorted.length - 1]!;
  const step = LADDER_DAYS[i]!;
  const next = last.timestamp + step * DAY_MS;
  return { step, next, due: now >= next, misconception: last.misconceptionHits > 0 };
}
