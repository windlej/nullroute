// Fix estimate (MAP-04f, scoring.md): how many of an incident's outages would meet their clear condition if every
// due card of one root were reviewed now and rated Hard or better. Right after a review R is 1, so those cards
// count 1. Other concepts are unchanged. An estimate only; it writes nothing.
import { mastery, type Weights } from './mastery.ts';
import { LINK_CLEAR_AT, NODE_CLEAR_AT } from './outages.ts';

export interface EstimateCard { R: number; due: boolean; seen: boolean }
export interface EstimateInputs {
  weights: Weights;
  /** Active cards and the L and T components per concept. */
  concepts: Record<string, { cards: EstimateCard[]; L: number | null; T: number | null }>;
}

const mean = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function fixEstimate(
  root: string, members: readonly { key: string; kind: 'link' | 'node'; target: string }[], inp: EstimateInputs,
): { clears: number; of: number } {
  const cardsOf = (id: string) => (inp.concepts[id]?.cards ?? []).map((c) => (id === root && c.due ? { ...c, R: 1, seen: true } : c));
  const rseen = (id: string) => mean(cardsOf(id).filter((c) => c.seen).map((c) => c.R));
  const M = (id: string) => {
    const cs = cardsOf(id);
    const c = inp.concepts[id];
    return mastery({ R: cs.length ? mean(cs.map((x) => (x.seen ? x.R : 0))) : null, L: c?.L ?? null, T: c?.T ?? null }, inp.weights);
  };
  let clears = 0;
  for (const o of members) {
    if (o.kind === 'node') { if (M(o.target) >= NODE_CLEAR_AT) clears++; continue; }
    const [from, to] = o.target.split('>') as [string, string];
    const a = rseen(from), b = rseen(to);
    if (a !== null && b !== null && Math.min(a, b) >= LINK_CLEAR_AT) clears++;
  }
  return { clears, of: members.length };
}
