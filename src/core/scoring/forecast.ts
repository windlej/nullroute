// Forecast (MAP-10): projected mastery, health, links, and outage count at now plus N days, assuming no further
// reviews, labs, or teach-backs. Pure: it reads its input and writes nothing.
import type { ScoredCard } from './retrievability.ts';
import { conceptMastery, type LabRunLite, type Weights } from './mastery.ts';
import { computeHealth, type Health, type LinkState } from './health.ts';
import { updateOutages, type ActiveOutage } from './outages.ts';

const DAY = 86_400_000;
export const FORECAST_MAX_DAYS = 90;

export interface ForecastConcept {
  id: string;
  prerequisites: string[];
  cards: ScoredCard[];
  teachback: { score: number; timestamp: number } | null;
  hasRubric: boolean;
  /** Seen is history (any review, lab, or teach-back), so it does not change with time. */
  seen: boolean;
  everHealthy: boolean;
}
export interface ForecastInput {
  now: number;
  concepts: ForecastConcept[];
  labRuns: LabRunLite[];
  labConcepts: Record<string, string[]>;
  weights?: Weights;
  enabledPlatforms?: readonly string[];
  /** Outages active now. */
  active: ActiveOutage[];
}
export interface Projection {
  days: number;
  at: number;
  nodes: Record<string, { health: Health; M: number }>;
  links: LinkState[];
  /** Active outages at `at`: today's, less those that would clear, plus those that would be raised. */
  outages: number;
  outageKeys: string[];
}

export function forecast(input: ForecastInput, days: number): Projection {
  const d = Math.max(0, Math.min(FORECAST_MAX_DAYS, Math.round(days)));
  const at = input.now + d * DAY;
  const per = input.concepts.map((c) => {
    const m = conceptMastery({
      conceptId: c.id, cards: c.cards, labRuns: input.labRuns, labConcepts: input.labConcepts, teachback: c.teachback, hasRubric: c.hasRubric,
    }, { now: at, weights: input.weights, enabledPlatforms: input.enabledPlatforms });
    return { c, m };
  });
  const health = computeHealth(per.map(({ c, m }) => ({ id: c.id, prerequisites: c.prerequisites, M: m.M, Rseen: m.Rseen, seen: c.seen })));
  const changes = updateOutages({
    deps: Object.fromEntries(input.concepts.map((c) => [c.id, c.prerequisites])),
    links: health.links.map((l) => ({ from: l.from, to: l.to, H: l.H })),
    nodes: per.map(({ c, m }) => ({ id: c.id, M: m.M, everHealthy: c.everHealthy })),
  }, input.active);
  const cleared = new Set(changes.cleared);
  const keys = [...input.active.map((a) => a.key).filter((k) => !cleared.has(k)), ...changes.raised.map((r) => r.key)];
  return {
    days: d,
    at,
    nodes: Object.fromEntries(per.map(({ c, m }) => [c.id, { health: health.nodes[c.id]!, M: m.M }])),
    links: health.links,
    outages: keys.length,
    outageKeys: keys,
  };
}
