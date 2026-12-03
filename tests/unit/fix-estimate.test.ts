import { describe, it, expect } from 'vitest';
import { fixEstimate, type EstimateInputs } from '../../src/core/scoring/fix-estimate.ts';

const card = (R: number, due = false) => ({ R, due, seen: true });
// a is the root; b and c depend on a; e depends on c.
const base: EstimateInputs = {
  weights: { r: 0.5, l: 0.3, t: 0.2 },
  concepts: {
    a: { cards: [card(0.5, true), card(0.6, true)], L: null, T: null },
    b: { cards: [card(0.95)], L: null, T: null },
    c: { cards: [card(0.95)], L: null, T: null },
    e: { cards: [card(0.5)], L: null, T: null },
  },
};
const link = (t: string) => ({ key: `link:${t}`, kind: 'link' as const, target: t });

describe('fix estimate (MAP-04f)', () => {
  it('counts the member outages that would clear if every due card of the root were reviewed now', () => {
    // a>b and a>c recover to 0.95; c>e stays at 0.5 because e is the weak end.
    expect(fixEstimate('a', [link('a>b'), link('a>c'), link('c>e')], base)).toEqual({ clears: 2, of: 3 });
  });
  it('a root with no due cards changes nothing', () => {
    const inp: EstimateInputs = { ...base, concepts: { ...base.concepts, a: { cards: [card(0.5), card(0.6)], L: null, T: null } } };
    expect(fixEstimate('a', [link('a>b')], inp)).toEqual({ clears: 0, of: 1 });
  });
  it('counts a node outage that would recover to M 0.6 or more', () => {
    const inp: EstimateInputs = { ...base, concepts: { ...base.concepts, a: { cards: [card(0.2, true), card(0.3, true)], L: 0.4, T: null } } };
    // After: R = 1, L = 0.4, so M = (0.5 * 1 + 0.3 * 0.4) / 0.8 = 0.775.
    expect(fixEstimate('a', [{ key: 'node:a', kind: 'node', target: 'a' }], inp)).toEqual({ clears: 1, of: 1 });
  });
  it('writes nothing: the inputs are unchanged', () => {
    const copy = JSON.parse(JSON.stringify(base));
    fixEstimate('a', [link('a>b')], base);
    expect(base).toEqual(copy);
  });
});
