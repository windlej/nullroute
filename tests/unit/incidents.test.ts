import { describe, it, expect } from 'vitest';
import { incidents, outageCause, type IncidentInputs } from '../../src/core/scoring/incidents.ts';
import { blastSet } from '../../src/core/scoring/outages.ts';

// a -> b -> c -> d, b -> e; x -> y stands apart.
const deps: Record<string, string[]> = { a: [], b: ['a'], c: ['b'], d: ['c'], e: ['b'], x: [], y: ['x'] };
const stage: Record<string, number> = { a: 0, b: 1, c: 2, d: 3, e: 2, x: 0, y: 1 };
const link = (from: string, to: string, raisedAt = 0) => ({ key: `link:${from}>${to}`, kind: 'link' as const, target: `${from}>${to}`, raisedAt });
const node = (id: string, raisedAt = 0) => ({ key: `node:${id}`, kind: 'node' as const, target: id, raisedAt });
const inputs = (Rseen: Record<string, number | null>): IncidentInputs => ({ deps, stage, Rseen });

describe('outage cause (scoring.md, Incidents)', () => {
  it('is the node of a node outage', () => {
    expect(outageCause(node('c'), inputs({}))).toBe('c');
  });
  it('is the link end with the lower R_seen', () => {
    expect(outageCause(link('a', 'b'), inputs({ a: 0.9, b: 0.5 }))).toBe('b');
    expect(outageCause(link('a', 'b'), inputs({ a: 0.5, b: 0.9 }))).toBe('a');
  });
  it('is the prerequisite on a tie or when R_seen is unknown', () => {
    expect(outageCause(link('a', 'b'), inputs({ a: 0.6, b: 0.6 }))).toBe('a');
    expect(outageCause(link('a', 'b'), inputs({}))).toBe('a');
  });
});

describe('blastSet', () => {
  it('is the dependents of a node, or the dependent end and its dependents for a link', () => {
    expect([...blastSet({ kind: 'node', target: 'b' }, deps)].sort()).toEqual(['c', 'd', 'e']);
    expect([...blastSet({ kind: 'link', target: 'b>c' }, deps)].sort()).toEqual(['c', 'd']);
  });
});

describe('incidents (MAP-04b to MAP-04d)', () => {
  it('groups three outages under one root, with the union blast radius, not the sum', () => {
    // Causes: a (a>b, a weaker), b (b>c), b (b>e). a is a prerequisite of b, so all three share one incident.
    const R = { a: 0.4, b: 0.5, c: 0.95, e: 0.95 };
    const out = incidents([link('a', 'b', 30), link('b', 'c', 10), link('b', 'e', 20)], inputs(R));
    expect(out).toHaveLength(1);
    const i = out[0]!;
    expect(i.roots).toEqual(['a']);
    expect(i.causes).toEqual(['a', 'b']);
    expect(i.members.sort()).toEqual(['link:a>b', 'link:b>c', 'link:b>e']);
    // Blast sets: {b,c,d,e}, {c,d}, {e}. Union 4; the sum would be 7.
    expect(i.blastRadius).toBe(4);
    expect(i.openedAt).toBe(10);
  });
  it('keeps unrelated roots apart, sorted by blast radius', () => {
    const out = incidents([link('x', 'y'), node('b')], inputs({ x: 0.3, y: 0.9 }));
    expect(out.map((i) => i.roots)).toEqual([['b'], ['x']]);
    expect(out.map((i) => i.blastRadius)).toEqual([3, 1]);
  });
  it('an R_seen tie on a link picks the prerequisite as cause and root', () => {
    const out = incidents([link('b', 'c')], inputs({ b: 0.6, c: 0.6 }));
    expect(out[0]!.roots).toEqual(['b']);
  });
  it('orders fix paths: roots by blast radius, then other causes by stage, then ID', () => {
    // Two roots, a and x, joined by no relation, cannot share; within one incident a root precedes deeper causes.
    const out = incidents([node('a'), node('c'), node('e')], inputs({}));
    expect(out).toHaveLength(1);
    expect(out[0]!.causes).toEqual(['a', 'c', 'e']);
    expect(out[0]!.roots).toEqual(['a']);
  });
  it('two sibling causes with no relation are two incidents', () => {
    const out = incidents([node('c'), node('e')], inputs({}));
    expect(out).toHaveLength(2);
  });
  it('returns no incidents for no outages', () => {
    expect(incidents([], inputs({}))).toEqual([]);
  });
});
