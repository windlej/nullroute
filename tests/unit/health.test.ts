import { describe, it, expect } from 'vitest';
import { nodeBaseHealth, linkBaseHealth, computeHealth, type HealthNode } from '../../src/core/scoring/health.ts';

describe('node health thresholds (MAP-01, A11Y-04)', () => {
  const cases: [number, string][] = [
    [1, 'healthy'], [0.8, 'healthy'], [0.7999, 'aging'], [0.5, 'aging'], [0.4999, 'down'], [0, 'down'],
  ];
  for (const [m, want] of cases) {
    it(`M ${m} is ${want}`, () => expect(nodeBaseHealth(m, true)).toBe(want));
  }
  it('a node with no review, lab, or teach-back is unseen at any M', () => {
    expect(nodeBaseHealth(0, false)).toBe('unseen');
  });
});

describe('link health thresholds', () => {
  const cases: [number, string][] = [[1, 'healthy'], [0.85, 'healthy'], [0.8499, 'aging'], [0.7, 'aging'], [0.6999, 'down'], [0, 'down']];
  for (const [h, want] of cases) {
    it(`H ${h} is ${want}`, () => expect(linkBaseHealth(h, 0.99)).toBe(want));
    it(`H ${h} uses the lower endpoint (swapped)`, () => expect(linkBaseHealth(0.99, h)).toBe(want));
  }
  it('is unseen when either end has no reviewed card', () => {
    expect(linkBaseHealth(null, 0.9)).toBe('unseen');
    expect(linkBaseHealth(0.9, null)).toBe('unseen');
  });
});

const n = (id: string, prerequisites: string[], M: number, Rseen: number | null, seen = true): HealthNode => ({ id, prerequisites, M, Rseen, seen });

describe('graph health (MAP-01)', () => {
  it('a concept with unreviewed cards only has Unseen links', () => {
    const r = computeHealth([n('a', [], 0.9, 0.95), n('b', ['a'], 0, null, false)]);
    expect(r.links).toEqual([{ from: 'a', to: 'b', health: 'unseen', H: null }]);
  });
  it('a link takes the lower R_seen', () => {
    const r = computeHealth([n('a', [], 0.9, 0.95), n('b', ['a'], 0.9, 0.6)]);
    expect(r.links[0]).toMatchObject({ health: 'down', H: 0.6 });
  });
  it('an unseen node is locked when a prerequisite is down or unseen', () => {
    const r = computeHealth([n('a', [], 0.2, 0.5), n('b', ['a'], 0, null, false), n('c', [], 0, null, false), n('d', ['c'], 0, null, false)]);
    expect(r.nodes).toMatchObject({ a: 'down', b: 'locked', c: 'unseen', d: 'locked' });
  });
  it('an unseen node whose prerequisites are healthy stays unseen', () => {
    const r = computeHealth([n('a', [], 0.9, 0.95), n('b', ['a'], 0, null, false)]);
    expect(r.nodes.b).toBe('unseen');
  });
  it('a seen node is never locked', () => {
    const r = computeHealth([n('a', [], 0, null, false), n('b', ['a'], 0.9, 0.9)]);
    expect(r.nodes.b).toBe('healthy');
  });
  it('a link into a locked node is locked', () => {
    const r = computeHealth([n('a', [], 0.2, 0.5), n('b', ['a'], 0, null, false)]);
    expect(r.links[0]?.health).toBe('locked');
  });
  it('ignores prerequisites that are not in the graph', () => {
    const r = computeHealth([n('b', ['ghost'], 0.9, 0.9)]);
    expect(r.links).toEqual([]);
  });
});
