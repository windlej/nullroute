// Map events (MAP-13, A11Y-05): health state changes and outage raises and clears between two computed states.
// Returns data and codes only; ui renders the words (CL-032).
import type { Health } from './health.ts';

export interface StateRow { id: string; health: Health; M: number }
export interface StateTransition { id: string; from: Health; to: Health; dM: number }

/** One entry per concept whose health state differs between `before` and `after`, in `after` order. */
export function stateTransitions(before: readonly StateRow[], after: readonly StateRow[]): StateTransition[] {
  const prev = new Map(before.map((r) => [r.id, r]));
  const out: StateTransition[] = [];
  for (const r of after) {
    const p = prev.get(r.id);
    if (p && p.health !== r.health) out.push({ id: r.id, from: p.health, to: r.health, dM: r.M - p.M });
  }
  return out;
}

export interface OutageLite { key: string; kind: 'link' | 'node'; target: string; raisedAt: number }
export interface OutageTransitions {
  raised: { key: string; kind: 'link' | 'node'; target: string }[];
  /** `openMs` is the time from raise to `now`, the clear time. */
  cleared: { key: string; kind: 'link' | 'node'; target: string; openMs: number }[];
}

export function outageTransitions(before: readonly OutageLite[], after: readonly OutageLite[], now: number): OutageTransitions {
  const was = new Set(before.map((o) => o.key)), is = new Set(after.map((o) => o.key));
  return {
    raised: after.filter((o) => !was.has(o.key)).map((o) => ({ key: o.key, kind: o.kind, target: o.target })),
    cleared: before.filter((o) => !is.has(o.key)).map((o) => ({ key: o.key, kind: o.kind, target: o.target, openMs: now - o.raisedAt })),
  };
}

/** Whole days, hours, and minutes in `ms`, each floored; negative input counts as 0. */
export function durationParts(ms: number): { d: number; h: number; min: number } {
  const m = Math.max(0, Math.floor(ms / 60_000));
  return { d: Math.floor(m / 1440), h: Math.floor((m % 1440) / 60), min: m % 60 };
}
