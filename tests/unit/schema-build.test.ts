import { describe, it, expect } from 'vitest';
import {
  BlueprintSchema, PlanSchema, BundleSchema, GraphSchema, ProgressExportSchema,
} from '../../src/core/schema/index.ts';

const without = <T extends object>(o: T, k: string): Record<string, unknown> => { const c = { ...o } as Record<string, unknown>; delete c[k]; return c; };
const blueprint = {
  id: 'bp-helpdesk-to-netadmin', title: 'Help desk to junior network admin',
  items: [
    { id: 'bp-1', title: 'Addressing and subnetting', weight: 2, tags: ['blueprint:addressing'] },
    { id: 'bp-2', title: 'Troubleshooting a LAN', weight: 3, tags: ['blueprint:core', 'blueprint:lan'] },
  ],
};
const plan = {
  id: 'plan-homelab', goal: 'bp-helpdesk-to-netadmin', hours_per_week: 6, start: '2026-11-30',
  deadline: '2027-03-15', review_reserve: 0.25,
  weeks: [{ week: 1, items: [{ node: 'lnx-shell-basics', kind: 'write', minutes: 90, why: 'prerequisite of lnx-pipes-redirects' }] }],
};
const bundle = {
  schemaVersion: 1, hash: 'abc123', has_fixtures: true,
  domains: [{ id: 'routing', title: 'Routing', default_node_type: 'router' }],
  concepts: [], platform_views: [], cards: [], labs: [],
};
const graph = {
  schemaVersion: 1, hash: 'abc123',
  domains: [{ id: 'routing', x: 0, y: 0, z: 0 }],
  nodes: [{ id: 'a', domain: 'routing', stage: 0, node_type: 'router', x: 1, y: 2, z: 3 }],
  links: [{ from: 'a', to: 'b' }],
};
const exp = {
  schemaVersion: 1, contentHash: 'abc123', exportedAt: '2026-11-28T00:00:00.000Z',
  tables: { cards: [], reviews: [], teachbacks: [], labRuns: [], snapshots: [], outages: [], plans: [], settings: [] },
};

describe('blueprint (SCR-06 input)', () => {
  it('accepts the example', () => expect(BlueprintSchema.safeParse(blueprint).success).toBe(true));
  it('rejects a missing weight', () => {
    const b = structuredClone(blueprint);
    delete (b.items[0] as Record<string, unknown>).weight;
    expect(BlueprintSchema.safeParse(b).success).toBe(false);
  });
});

describe('plan file', () => {
  it('accepts the example and a missing deadline', () => {
    expect(PlanSchema.safeParse(plan).success).toBe(true);
        expect(PlanSchema.safeParse(without(plan, 'deadline')).success).toBe(true);
  });
  it('rejects an item with no why', () => {
    const p = structuredClone(plan);
    delete (p.weeks[0]!.items[0] as Record<string, unknown>).why;
    expect(PlanSchema.safeParse(p).success).toBe(false);
  });
});

describe('compiled bundle (CNT-01)', () => {
  it('accepts a bundle with a hash', () => expect(BundleSchema.safeParse(bundle).success).toBe(true));
  it('rejects a bundle with no hash', () => {
        expect(BundleSchema.safeParse(without(bundle, 'hash')).success).toBe(false);
  });
});

describe('graph.json (MAP-01)', () => {
  it('accepts the example', () => expect(GraphSchema.safeParse(graph).success).toBe(true));
  it('a node with no position fails', () => {
    const g = structuredClone(graph);
    delete (g.nodes[0] as Record<string, unknown>).x;
    expect(GraphSchema.safeParse(g).success).toBe(false);
  });
});

describe('progress export (DAT-02a, DAT-02d)', () => {
  it('accepts the example', () => expect(ProgressExportSchema.safeParse(exp).success).toBe(true));
  it('fails without schemaVersion', () => {
        expect(ProgressExportSchema.safeParse(without(exp, 'schemaVersion')).success).toBe(false);
  });
  it('fails without the content hash', () => {
        expect(ProgressExportSchema.safeParse(without(exp, 'contentHash')).success).toBe(false);
  });
});
