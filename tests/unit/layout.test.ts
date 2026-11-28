import { describe, it, expect } from 'vitest';
import { computeLayout, type LayoutInput } from '../../scripts/layout.ts';

function sample(): LayoutInput {
  const domains = ['routing', 'linux-basics', 'troubleshooting', 'switching'];
  const nodes: LayoutInput['nodes'] = [];
  const links: LayoutInput['links'] = [];
  for (const d of domains) {
    for (let i = 0; i < 9; i++) nodes.push({ id: `${d}-${i}`, domain: d, stage: i % 3 });
    for (let i = 1; i < 9; i++) links.push({ from: `${d}-${i - 1}`, to: `${d}-${i}` });
  }
  links.push({ from: 'routing-3', to: 'switching-4' }, { from: 'linux-basics-2', to: 'troubleshooting-5' });
  return { domains, nodes, links };
}

describe('layout (MAP-01)', () => {
  it('two runs of the same input give identical positions', () => {
    expect(computeLayout(sample())).toEqual(computeLayout(sample()));
  });
  it('input order does not change positions', () => {
    const a = sample();
    const b = { ...a, nodes: [...a.nodes].reverse(), domains: [...a.domains].reverse() };
    const norm = (l: ReturnType<typeof computeLayout>) => ({
      nodes: [...l.nodes].sort((x, y) => x.id.localeCompare(y.id)),
      domains: [...l.domains].sort((x, y) => x.id.localeCompare(y.id)),
    });
    expect(norm(computeLayout(b))).toEqual(norm(computeLayout(a)));
  });
  it('every node is nearer its own domain center than any other', () => {
    const input = sample();
    const l = computeLayout(input);
    const centers = new Map(l.domains.map((d) => [d.id, d]));
    const dist = (n: { x: number; z: number }, c: { x: number; z: number }) => Math.hypot(n.x - c.x, n.z - c.z);
    for (const n of l.nodes) {
      const dom = input.nodes.find((x) => x.id === n.id)!.domain;
      const own = dist(n, centers.get(dom)!);
      for (const [id, c] of centers) if (id !== dom) expect(own, `${n.id} vs ${id}`).toBeLessThan(dist(n, c));
    }
  });
  it('a stage 2 node sits higher than a stage 0 node in the same domain', () => {
    const input = sample();
    const l = computeLayout(input);
    const y = (id: string) => l.nodes.find((n) => n.id === id)!.y;
    expect(y('routing-2')).toBeGreaterThan(y('routing-0'));
    expect(y('routing-1')).toBeGreaterThan(y('routing-0'));
  });
  it('domain centers sit on a ring', () => {
    const l = computeLayout(sample());
    const radii = l.domains.map((d) => Math.hypot(d.x, d.z));
    for (const r of radii) expect(r).toBeCloseTo(radii[0]!, 3);
  });
  it('handles one domain and no nodes', () => {
    expect(computeLayout({ domains: ['a'], nodes: [], links: [] }).domains).toHaveLength(1);
    const one = computeLayout({ domains: ['a'], nodes: [{ id: 'n', domain: 'a', stage: 0 }], links: [] });
    expect(one.nodes).toHaveLength(1);
  });
  it('nodes of one domain do not stack on the same point', () => {
    const l = computeLayout(sample());
    const pts = new Set(l.nodes.map((n) => `${n.x},${n.z}`));
    expect(pts.size).toBe(l.nodes.length);
  });
});

describe('layout in the build (MAP-01)', () => {
  it('two builds of the same content write identical graph.json positions', async () => {
    const path = await import('node:path');
    const { buildContent } = await import('../../scripts/build-content.ts');
    const base = path.resolve(import.meta.dirname, '../fixtures/content-bad/base');
    const a = buildContent({ roots: [base], root: base }).graph;
    const b = buildContent({ roots: [base], root: base }).graph;
    expect(a).toBeDefined();
    expect(a).toEqual(b);
    const fxB = a!.nodes.find((n) => n.id === 'fx-b')!;
    const fxA = a!.nodes.find((n) => n.id === 'fx-a')!;
    expect(fxB.y).toBeGreaterThan(fxA.y);
  });
});
