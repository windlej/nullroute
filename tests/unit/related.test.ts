// MAP-08, MAP-09: prerequisites and dependents of a concept, and hop distances to dependents (T72, T74).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { relatedSet, dependentHops } from '../../src/core/graph/related.ts';
import type { Graph } from '../../src/core/schema/index.ts';

const graph = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../public/graph.json'), 'utf8')) as Graph;
const sorted = (s: Set<string>) => [...s].sort();

describe('relatedSet (MAP-08)', () => {
  it('returns transitive prerequisites and transitive dependents of net-arp', () => {
    const r = relatedSet('net-arp', graph.links);
    expect(sorted(r.prerequisites)).toEqual(['net-ipv4-addressing']);
    expect(sorted(r.dependents)).toEqual(['net-default-gateway', 'net-icmp-ping']);
    expect(r.prerequisites.has('net-arp')).toBe(false);
    expect(r.dependents.has('net-cidr-subnet-masks')).toBe(false);
  });
  it('a root has no prerequisites and every descendant as a dependent', () => {
    const r = relatedSet('net-ipv4-addressing', graph.links);
    expect(sorted(r.prerequisites)).toEqual([]);
    expect(sorted(r.dependents)).toEqual(['net-arp', 'net-cidr-subnet-masks', 'net-default-gateway', 'net-icmp-ping']);
  });
  it('a leaf has every ancestor as a prerequisite', () => {
    const r = relatedSet('net-icmp-ping', graph.links);
    expect(sorted(r.prerequisites)).toEqual(['net-arp', 'net-cidr-subnet-masks', 'net-default-gateway', 'net-ipv4-addressing']);
    expect(sorted(r.dependents)).toEqual([]);
  });
  it('terminates on a cycle', () => {
    const r = relatedSet('a', [{ from: 'a', to: 'b' }, { from: 'b', to: 'a' }]);
    expect(sorted(r.dependents)).toEqual(['b']);
    expect(sorted(r.prerequisites)).toEqual(['b']);
  });
});

describe('dependentHops (MAP-09)', () => {
  it('gives each transitive dependent its shortest hop count, and the links of each hop', () => {
    const h = dependentHops('net-ipv4-addressing', graph.links);
    expect(Object.fromEntries(h.distance)).toEqual({
      'net-arp': 1, 'net-cidr-subnet-masks': 1, 'net-default-gateway': 2, 'net-icmp-ping': 3,
    });
    expect(h.hops.map((links) => links.map((l) => `${l.from}>${l.to}`).sort())).toEqual([
      ['net-ipv4-addressing>net-arp', 'net-ipv4-addressing>net-cidr-subnet-masks'],
      ['net-arp>net-default-gateway', 'net-cidr-subnet-masks>net-default-gateway'],
      ['net-default-gateway>net-icmp-ping'],
    ]);
  });
  it('from several sources, releases each dependent on its shortest hop (MAP-09b)', () => {
    const h = dependentHops(['net-arp', 'net-cidr-subnet-masks'], graph.links);
    expect(Object.fromEntries(h.distance)).toEqual({ 'net-default-gateway': 1, 'net-icmp-ping': 2 });
    expect(h.hops.map((links) => links.map((l) => `${l.from}>${l.to}`).sort())).toEqual([
      ['net-arp>net-default-gateway', 'net-cidr-subnet-masks>net-default-gateway'],
      ['net-default-gateway>net-icmp-ping'],
    ]);
  });
  it('a source that depends on another source is not a dependent (MAP-09b)', () => {
    const h = dependentHops(['net-arp', 'net-default-gateway'], graph.links);
    expect(Object.fromEntries(h.distance)).toEqual({ 'net-icmp-ping': 1 });
  });
  it('a leaf has no hops', () => {
    expect(dependentHops('net-icmp-ping', graph.links).hops).toEqual([]);
  });
});
