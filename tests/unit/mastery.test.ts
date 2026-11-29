import { describe, it, expect } from 'vitest';
import { mastery, labScore, bestLabScore, teachbackComponent, conceptMastery, decay, DEFAULT_WEIGHTS } from '../../src/core/scoring/mastery.ts';
import { conceptR } from '../../src/core/scoring/retrievability.ts';
import { newCardState, reviewCard } from '../../src/core/srs/fsrs.ts';
import { fixedClock } from '../../src/core/srs/clock.ts';

const W = DEFAULT_WEIGHTS;
const DAY = 86_400_000;
const T0 = Date.parse('2026-11-28T12:00:00Z');

describe('mastery formula (SCR-01), test vectors from scoring.md', () => {
  it('0.9 / 1.0 / 0.5 with default weights is 0.85', () => {
    expect(mastery({ R: 0.9, L: 1.0, T: 0.5 }, W)).toBeCloseTo(0.85, 10);
  });
  it('0.9 / none / 0.5 drops L and renormalizes to 0.7857', () => {
    expect(mastery({ R: 0.9, L: null, T: 0.5 }, W)).toBeCloseTo(0.7857, 4);
  });
  it('0 / 0 / 0 is 0 for any weights', () => {
    expect(mastery({ R: 0, L: 0, T: 0 }, W)).toBe(0);
    expect(mastery({ R: 0, L: 0, T: 0 }, { r: 3, l: 1, t: 9 })).toBe(0);
  });
  it('non-default weights give the hand-computed M', () => {
    // (0.2*0.8 + 0.2*0.5 + 0.6*1.0) / 1.0 = 0.86
    expect(mastery({ R: 0.8, L: 0.5, T: 1.0 }, { r: 0.2, l: 0.2, t: 0.6 })).toBeCloseTo(0.86, 10);
    // weights that do not sum to 1: (1*0.8 + 1*0.5) / 2 = 0.65 with T absent
    expect(mastery({ R: 0.8, L: 0.5, T: null }, { r: 1, l: 1, t: 1 })).toBeCloseTo(0.65, 10);
  });
  it('every component absent gives 0', () => {
    expect(mastery({ R: null, L: null, T: null }, W)).toBe(0);
  });
  it('weights of zero for every present component give 0, not NaN', () => {
    expect(mastery({ R: 0.9, L: null, T: null }, { r: 0, l: 1, t: 1 })).toBe(0);
  });
});

describe('lab score (LAB-05b)', () => {
  it('a lab completed with two hints scores 0.8 before decay', () => {
    expect(labScore(2, 0, 120)).toBeCloseTo(0.8, 10);
  });
  it('the 0.4 floor applies before decay', () => {
    expect(labScore(9, 0, 120)).toBeCloseTo(0.4, 10);
    expect(labScore(9, 120, 120)).toBeCloseTo(0.2, 10);
  });
  it('a half-life of 0 disables decay', () => {
    expect(labScore(0, 1000, 0)).toBe(1);
  });
  it('decays by half at one half-life', () => {
    expect(decay(1, 120, 120)).toBeCloseTo(0.5, 10);
  });
  it('takes the best completed lab among labs that list the concept', () => {
    const labConcepts = { a: ['c1', 'c2'], b: ['c2'], c: ['c3'] };
    const runs = [
      { labId: 'a', hintsUsed: 3, finishedAt: T0 },
      { labId: 'b', hintsUsed: 0, finishedAt: T0 },
      { labId: 'c', hintsUsed: 0, finishedAt: T0 },
      { labId: 'a', hintsUsed: 0, finishedAt: null },
    ];
    expect(bestLabScore(runs, labConcepts, 'c1', T0, 120)).toBeCloseTo(0.7, 10);
    expect(bestLabScore(runs, labConcepts, 'c2', T0, 120)).toBeCloseTo(1, 10);
    expect(bestLabScore(runs, labConcepts, 'c9', T0, 120)).toBeNull();
  });
  it('a lab that lists the concept but was never completed counts 0', () => {
    expect(bestLabScore([{ labId: 'a', hintsUsed: 0, finishedAt: null }], { a: ['c1'] }, 'c1', T0, 120)).toBe(0);
  });
});

describe('teach-back component', () => {
  it('decays the latest score with a 90 day half-life', () => {
    expect(teachbackComponent({ score: 0.8, timestamp: T0 - 90 * DAY }, T0, 90)).toBeCloseTo(0.4, 10);
  });
  it('is null with no teach-back', () => {
    expect(teachbackComponent(null, T0, 90)).toBeNull();
  });
});

describe('retrievability (R and R_seen)', () => {
  const reviewed = (age: number) => reviewCard(newCardState(T0 - age * DAY), 'good', fixedClock(T0 - age * DAY)).state;
  it('counts unreviewed cards as 0 in R but leaves them out of R_seen', () => {
    const cards = [
      { platform: 'any' as const, suspended: false, state: reviewed(0) },
      { platform: 'any' as const, suspended: false, state: null },
    ];
    const r = conceptR(cards, T0);
    expect(r.R).toBeCloseTo(0.5, 5);
    expect(r.Rseen).toBeCloseTo(1, 5);
  });
  it('leaves suspended cards out of both', () => {
    const r = conceptR([{ platform: 'any', suspended: true, state: reviewed(0) }, { platform: 'any', suspended: false, state: null }], T0);
    expect(r.R).toBe(0);
    expect(r.Rseen).toBeNull();
  });
  it('a concept with no cards has no R component', () => {
    expect(conceptR([], T0)).toEqual({ R: null, Rseen: null });
  });
});

describe('conceptMastery', () => {
  it('composes R, L, and T', () => {
    const cards = [{ platform: 'any' as const, suspended: false, state: reviewCard(newCardState(T0), 'easy', fixedClock(T0)).state }];
    const out = conceptMastery({
      conceptId: 'c1', cards, labRuns: [{ labId: 'a', hintsUsed: 2, finishedAt: T0 }], labConcepts: { a: ['c1'] },
      teachback: { score: 0.5, timestamp: T0 },
    }, { now: T0, weights: W, labHalfLifeDays: 120, teachbackHalfLifeDays: 90 });
    expect(out.R).toBeCloseTo(1, 5);
    expect(out.L).toBeCloseTo(0.8, 10);
    expect(out.T).toBeCloseTo(0.5, 10);
    expect(out.M).toBeCloseTo((0.5 * 1 + 0.3 * 0.8 + 0.2 * 0.5) / 1, 5);
  });
});
