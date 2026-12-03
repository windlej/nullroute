import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { updateOutages, blastRadius, rankOutages, type OutageInputs, type ActiveOutage } from '../../src/core/scoring/outages.ts';
import { openDb } from '../../src/data/db.ts';
import { outagesRepo } from '../../src/data/repositories/outages.ts';

const deps = { a: [], b: ['a'], c: ['b'], d: ['b'], e: [] } as Record<string, string[]>;
const linkAB = (H: number | null): OutageInputs => ({ deps, links: [{ from: 'a', to: 'b', H }], nodes: [] });
const node = (id: string, M: number, everHealthy = true): OutageInputs => ({ deps, links: [], nodes: [{ id, M, everHealthy }] });

// Passing-review rule (CL-084, scoring.md clear test vectors): link a>b raised at t0 = 100, clear condition met.
describe('an outage clears only after a passing review (MAP-04a, CL-084)', () => {
  const active: ActiveOutage[] = [{ key: 'link:a>b', kind: 'link', target: 'a>b', raisedAt: 100 }];
  const withReviews = (latest: OutageInputs['latest']): OutageInputs => ({ ...linkAB(0.9), latest });
  it('clears with no reviews since the raise', () => {
    expect(updateOutages(withReviews({}), active).cleared).toEqual(['link:a>b']);
    expect(updateOutages(withReviews({ a: [{ cardId: 'a1', at: 50, rating: 'again' }] }), active).cleared).toEqual(['link:a>b']);
  });
  it('stays active when the latest review of a card since the raise was Again', () => {
    expect(updateOutages(withReviews({ a: [{ cardId: 'a1', at: 150, rating: 'again' }] }), active).cleared).toEqual([]);
  });
  it('clears once that card is next rated Hard', () => {
    expect(updateOutages(withReviews({ a: [{ cardId: 'a1', at: 200, rating: 'hard' }] }), active).cleared).toEqual(['link:a>b']);
  });
  it('checks both ends of a link', () => {
    const latest = { a: [{ cardId: 'a1', at: 150, rating: 'good' as const }], b: [{ cardId: 'b1', at: 160, rating: 'again' as const }] };
    expect(updateOutages(withReviews(latest), active).cleared).toEqual([]);
  });
  it('applies to node outages too', () => {
    const nodeActive: ActiveOutage[] = [{ key: 'node:b', kind: 'node', target: 'b', raisedAt: 100 }];
    const inp = (rating: 'again' | 'good'): OutageInputs => ({ ...node('b', 0.7), latest: { b: [{ cardId: 'b1', at: 120, rating }] } });
    expect(updateOutages(inp('again'), nodeActive).cleared).toEqual([]);
    expect(updateOutages(inp('good'), nodeActive).cleared).toEqual(['node:b']);
  });
  it('never changes the raise rules', () => {
    const inp: OutageInputs = { ...linkAB(0.5), latest: { a: [{ cardId: 'a1', at: 150, rating: 'easy' }] } };
    expect(updateOutages(inp, []).raised.map((o) => o.key)).toEqual(['link:a>b']);
  });
});

describe('link outages with hysteresis (MAP-04a)', () => {
  it('raises at 0.65, stays raised at 0.75, clears at 0.82', () => {
    let active: ActiveOutage[] = [];
    let r = updateOutages(linkAB(0.65), active);
    expect(r.raised.map((o) => o.key)).toEqual(['link:a>b']);
    active = r.raised;

    r = updateOutages(linkAB(0.75), active);
    expect(r.raised).toEqual([]);
    expect(r.cleared).toEqual([]);

    r = updateOutages(linkAB(0.82), active);
    expect(r.cleared).toEqual(['link:a>b']);
  });
  it('does not raise at exactly 0.70 and clears at exactly 0.80', () => {
    expect(updateOutages(linkAB(0.7), []).raised).toEqual([]);
    const active: ActiveOutage[] = [{ key: 'link:a>b', kind: 'link', target: 'a>b' }];
    expect(updateOutages(linkAB(0.8), active).cleared).toEqual(['link:a>b']);
  });
  it('does not raise twice for an active outage', () => {
    const active: ActiveOutage[] = [{ key: 'link:a>b', kind: 'link', target: 'a>b' }];
    expect(updateOutages(linkAB(0.5), active).raised).toEqual([]);
  });
  it('adding unreviewed cards never raises an outage (H is null)', () => {
    expect(updateOutages(linkAB(null), []).raised).toEqual([]);
  });
  it('an active outage stays while H is unknown', () => {
    const active: ActiveOutage[] = [{ key: 'link:a>b', kind: 'link', target: 'a>b' }];
    expect(updateOutages(linkAB(null), active).cleared).toEqual([]);
  });
});

describe('node outages (MAP-04a)', () => {
  it('a Healthy node at M 0.45 raises and clears at 0.6', () => {
    const r = updateOutages(node('b', 0.45), []);
    expect(r.raised.map((o) => o.key)).toEqual(['node:b']);
    expect(updateOutages(node('b', 0.55), r.raised).cleared).toEqual([]);
    expect(updateOutages(node('b', 0.6), r.raised).cleared).toEqual(['node:b']);
  });
  it('a node that never reached Healthy does not raise', () => {
    expect(updateOutages(node('b', 0.2, false), []).raised).toEqual([]);
  });
  it('M 0.5 does not raise', () => {
    expect(updateOutages(node('b', 0.5), []).raised).toEqual([]);
  });
});

describe('blast radius (MAP-04b)', () => {
  it('a node counts the concepts that transitively depend on it', () => {
    expect(blastRadius({ kind: 'node', target: 'a' }, deps)).toBe(3); // b, c, d
    expect(blastRadius({ kind: 'node', target: 'b' }, deps)).toBe(2);
    expect(blastRadius({ kind: 'node', target: 'e' }, deps)).toBe(0);
  });
  it('a link counts its dependent and everything that depends on it', () => {
    expect(blastRadius({ kind: 'link', target: 'a>b' }, deps)).toBe(3); // b, c, d
    expect(blastRadius({ kind: 'link', target: 'b>c' }, deps)).toBe(1);
  });
  it('raised outages carry their blast radius, and ranking sorts by it', () => {
    const r = updateOutages({ deps, links: [{ from: 'b', to: 'c', H: 0.1 }, { from: 'a', to: 'b', H: 0.1 }], nodes: [] }, []);
    expect(r.raised.map((o) => [o.key, o.blastRadius])).toEqual([['link:b>c', 1], ['link:a>b', 3]]);
    expect(rankOutages(r.raised).map((o) => o.key)).toEqual(['link:a>b', 'link:b>c']);
  });
});

describe('writing transitions (MAP-04a)', () => {
  it('stores a raise and a clear through the repository', async () => {
    const db = openDb('nr-outages-1');
    const repo = outagesRepo(db);
    await repo.apply({ raised: [{ key: 'link:a>b', kind: 'link', target: 'a>b', blastRadius: 3 }], cleared: [] }, 1000);
    expect(await repo.active()).toHaveLength(1);
    await repo.apply({ raised: [], cleared: ['link:a>b'] }, 2000);
    expect(await repo.active()).toHaveLength(0);
    const rows = await db.outages.toArray();
    expect(rows[0]).toMatchObject({ kind: 'link', target: 'a>b', raisedAt: 1000, clearedAt: 2000 });
  });
});
