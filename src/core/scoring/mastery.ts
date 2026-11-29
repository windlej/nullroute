import { conceptR, type ScoredCard } from './retrievability.ts';

export interface Weights { r: number; l: number; t: number }
export const DEFAULT_WEIGHTS: Weights = { r: 0.5, l: 0.3, t: 0.2 };
export const DEFAULT_LAB_HALF_LIFE_DAYS = 120;
export const DEFAULT_TEACHBACK_HALF_LIFE_DAYS = 90;

const DAY = 86_400_000;

/** null means the concept does not have the component; it is dropped and the weights renormalize. */
export interface Components { R: number | null; L: number | null; T: number | null }

export function mastery(c: Components, w: Weights = DEFAULT_WEIGHTS): number {
  let num = 0;
  let den = 0;
  if (c.R !== null) { num += w.r * c.R; den += w.r; }
  if (c.L !== null) { num += w.l * c.L; den += w.l; }
  if (c.T !== null) { num += w.t * c.T; den += w.t; }
  return den === 0 ? 0 : num / den;
}

/** Exponential decay with a half-life in days. A half-life of 0 disables decay. */
export function decay(value: number, ageDays: number, halfLifeDays: number): number {
  if (halfLifeDays <= 0 || ageDays <= 0) return value;
  return value * Math.pow(0.5, ageDays / halfLifeDays);
}

/** 1 minus 0.1 per hint, floored at 0.4, then decayed. The floor comes first (LAB-05b). */
export function labScore(hintsUsed: number, ageDays: number, halfLifeDays: number): number {
  return decay(Math.max(0.4, 1 - 0.1 * hintsUsed), ageDays, halfLifeDays);
}

export interface LabRunLite { labId: string; hintsUsed: number; finishedAt: number | null }

/**
 * Best completed lab among labs whose `concepts` list includes the concept.
 * null when no lab lists the concept; 0 when one does but none is completed.
 */
export function bestLabScore(runs: LabRunLite[], labConcepts: Record<string, string[]>, conceptId: string, now: number, halfLifeDays: number): number | null {
  const labs = Object.entries(labConcepts).filter(([, cs]) => cs.includes(conceptId)).map(([id]) => id);
  if (labs.length === 0) return null;
  const scores = runs
    .filter((r) => labs.includes(r.labId) && r.finishedAt !== null)
    .map((r) => labScore(r.hintsUsed, (now - r.finishedAt!) / DAY, halfLifeDays));
  return scores.length === 0 ? 0 : Math.max(...scores);
}

/** Latest teach-back score, decayed. null when the concept has never had a teach-back and has no rubric to attempt. */
export function teachbackComponent(latest: { score: number; timestamp: number } | null, now: number, halfLifeDays: number): number | null {
  if (latest === null) return null;
  return decay(latest.score, (now - latest.timestamp) / DAY, halfLifeDays);
}

export interface ConceptInputs {
  conceptId: string;
  cards: ScoredCard[];
  labRuns: LabRunLite[];
  /** lab id to the concept IDs the lab lists */
  labConcepts: Record<string, string[]>;
  teachback: { score: number; timestamp: number } | null;
  /** True when the concept has a rubric, so an unattempted teach-back counts 0 instead of being dropped. */
  hasRubric?: boolean;
}
export interface MasteryOptions {
  now: number;
  weights?: Weights;
  labHalfLifeDays?: number;
  teachbackHalfLifeDays?: number;
  enabledPlatforms?: readonly string[];
}
export interface ConceptMastery extends Components { M: number; Rseen: number | null }

export function conceptMastery(i: ConceptInputs, o: MasteryOptions): ConceptMastery {
  const { R, Rseen } = conceptR(i.cards, o.now, o.enabledPlatforms);
  const L = bestLabScore(i.labRuns, i.labConcepts, i.conceptId, o.now, o.labHalfLifeDays ?? DEFAULT_LAB_HALF_LIFE_DAYS);
  const tb = teachbackComponent(i.teachback, o.now, o.teachbackHalfLifeDays ?? DEFAULT_TEACHBACK_HALF_LIFE_DAYS);
  const T = tb ?? (i.hasRubric ? 0 : null);
  return { R, L, T, Rseen, M: mastery({ R, L, T }, o.weights ?? DEFAULT_WEIGHTS) };
}
