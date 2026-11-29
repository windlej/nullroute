// MAP-10: projected health, mastery, and outage count at now plus N days with no new activity (T73).
import { describe, it, expect } from 'vitest';
import { forecast, type ForecastInput } from '../../src/core/scoring/forecast.ts';
import { computeHealth } from '../../src/core/scoring/health.ts';
import { conceptMastery } from '../../src/core/scoring/mastery.ts';
import { newCardState, reviewCard } from '../../src/core/srs/fsrs.ts';
import { fixedClock } from '../../src/core/srs/clock.ts';

const DAY = 86_400_000;
const NOW = Date.parse('2026-11-28T12:00:00Z');
const reviewed = (daysAgo: number) => {
  const t = NOW - daysAgo * DAY;
  return reviewCard(newCardState(t), 'good', fixedClock(t)).state;
};
const card = (daysAgo: number) => ({ platform: 'any' as const, suspended: false, state: reviewed(daysAgo) });

function input(): ForecastInput {
  return {
    now: NOW,
    concepts: [
      { id: 'a', prerequisites: [], cards: [card(1), card(1)], teachback: null, hasRubric: false, seen: true, everHealthy: true },
      { id: 'b', prerequisites: ['a'], cards: [card(1)], teachback: null, hasRubric: false, seen: true, everHealthy: true },
      { id: 'c', prerequisites: ['b'], cards: [{ platform: 'any', suspended: false, state: null }], teachback: null, hasRubric: false, seen: false, everHealthy: false },
    ],
    labRuns: [],
    labConcepts: {},
    active: [],
  };
}

describe('forecast (MAP-10)', () => {
  it('at 0 days equals the current health and mastery', () => {
    const inp = input();
    const p = forecast(inp, 0);
    const current = computeHealth(inp.concepts.map((c) => {
      const m = conceptMastery({ conceptId: c.id, cards: c.cards, labRuns: [], labConcepts: {}, teachback: null, hasRubric: false }, { now: NOW });
      return { id: c.id, prerequisites: c.prerequisites, M: m.M, Rseen: m.Rseen, seen: c.seen };
    }));
    expect(Object.fromEntries(Object.entries(p.nodes).map(([k, v]) => [k, v.health]))).toEqual(current.nodes);
    expect(p.links).toEqual(current.links);
    expect(p.at).toBe(NOW);
    expect(p.outages).toBe(0);
  });

  it('mastery never rises as N grows', () => {
    const inp = input();
    let prev = forecast(inp, 0);
    for (let d = 1; d <= 90; d++) {
      const p = forecast(inp, d);
      for (const id of Object.keys(p.nodes)) expect(p.nodes[id]!.M).toBeLessThanOrEqual(prev.nodes[id]!.M + 1e-12);
      prev = p;
    }
  });

  it('a link that falls below 0.7 raises an outage, so the projected count rises', () => {
    const inp = input();
    expect(forecast(inp, 0).outages).toBe(0);
    const late = forecast(inp, 90);
    expect(late.links.find((l) => l.from === 'a' && l.to === 'b')!.H!).toBeLessThan(0.7);
    expect(late.outages).toBeGreaterThan(0);
    expect(late.outageKeys).toContain('link:a>b');
    expect(late.at).toBe(NOW + 90 * DAY);
  });

  it('keeps active outages that would not clear and drops none it cannot see', () => {
    const inp = { ...input(), active: [{ key: 'node:zz', kind: 'node' as const, target: 'zz' }] };
    expect(forecast(inp, 30).outageKeys).toContain('node:zz');
  });

  it('clamps N to 0 to 90 days and does not mutate its input', () => {
    const inp = input();
    const before = JSON.stringify(inp);
    expect(forecast(inp, 400).days).toBe(90);
    expect(forecast(inp, -5).days).toBe(0);
    expect(JSON.stringify(inp)).toBe(before);
  });
});
