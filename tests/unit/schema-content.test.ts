import { describe, it, expect } from 'vitest';
import {
  SchemaPlatform, ShippedPlatform, DomainListSchema, ConceptSchema, PlatformViewSchema,
  CardSchema, LabSchema, ReferenceSchema,
} from '../../src/core/schema/index.ts';

const without = <T extends object>(o: T, k: string): Record<string, unknown> => { const c = { ...o } as Record<string, unknown>; delete c[k]; return c; };
const ref = {
  key: 'rfc1122-gw', type: 'rfc', id: 1122, title: 'Requirements for Internet Hosts', section: '3.3.1',
  url: 'https://www.rfc-editor.org/rfc/rfc1122#section-3.3.1', role: 'primary', verified: '2026-11-27',
};

const concept = {
  fixture: true, id: 'net-default-gateway', title: 'Default gateway', domain: 'routing', track: 'NET', stage: 1,
  prerequisites: ['net-arp'], tags: ['routing'], difficulty: 1, status: 'draft', platforms: ['linux', 'frr'],
  est_minutes: { write: 90, cards: 30, lab: 20, teachback: 15 },
  why_it_matters: 'Fixture text.', references: [ref], open_questions: [],
  rubric: { key_points: ['a'], misconceptions: ['b'] },
};

const lab = () => ({
  fixture: true, id: 'lab-dead-air', title: 'Dead Air', stage: 1, difficulty: 1, est_minutes: 20,
  concepts: ['net-default-gateway'], platforms: ['linux', 'frr'], references: [],
  story: 'Fixture story.',
  topology: {
    nodes: [
      { id: 'ws1', type: 'host', os: 'linux', shell: true,
        interfaces: [{ name: 'eth0', ip: '10.0.1.50/24', link: 'sw1/swp1' }],
        routes: [{ dst: 'default', via: '10.0.1.1' }] },
      { id: 'sw1', type: 'switch', os: 'linux', ports: [{ name: 'swp1' }, { name: 'swp2' }] },
      { id: 'gw', type: 'router', os: 'linux', routing: 'frr', hostname: 'gw1', shell: true, ip_forwarding: true,
        interfaces: [{ name: 'eth0', ip: '10.0.1.1/24', link: 'sw1/swp2', admin: 'up' }] },
    ],
  },
  default_fault: 'no-default-route',
  fault_pool: [
    { id: 'no-default-route', apply: { node: 'ws1', remove_route: 'default' },
      question: { prompt: 'What fails first?', choices: ['a', 'b', 'c'], answer: 1 },
      solution: [{ node: 'ws1', run: 'ip route add default via 10.0.1.1' }] },
    { id: 'gw-iface-shutdown', apply: { node: 'gw', set_interface_admin: { name: 'eth1', admin: 'down' } },
      question: { prompt: 'Where?', choices: ['a', 'b'], answer: 1 },
      solution: [{ node: 'gw', platform: 'frr', run: 'no shutdown' }] },
  ],
  objectives: [
    { id: 'o1', kind: 'observation', text: 'Look', assert: { event: 'command_run', node: 'ws1', platform: 'linux', command: 'ip route' } },
    { id: 'o3', kind: 'question', from_fault: true },
    { id: 'o4', kind: 'state', text: 'ws1 reaches fs1', assert: { reachable: { from: 'ws1', to: '10.0.2.20', proto: 'icmp' } } },
  ],
  hints: [{ level: 1, text: 'h1' }, { level: 2, text: 'h2' }, { level: 3, text: 'h3' }],
  walkthrough: 'x',
  rubric: { postmortem: ['Names the root cause'] },
});

describe('platform enums (PLT-01, PLT-02a)', () => {
  it('SchemaPlatform has five values, ShippedPlatform two', () => {
    expect(SchemaPlatform.options).toEqual(['linux', 'frr', 'ios', 'junos', 'fortios']);
    expect(ShippedPlatform.options).toEqual(['linux', 'frr']);
  });
});

describe('domain list (CNT-01)', () => {
  it('accepts the example', () => {
    expect(DomainListSchema.safeParse({ fixture: true, domains: [{ id: 'routing', title: 'Routing', default_node_type: 'router' }] }).success).toBe(true);
  });
  it('rejects an unknown node type', () => {
    expect(DomainListSchema.safeParse({ domains: [{ id: 'r', title: 'R', default_node_type: 'toaster' }] }).success).toBe(false);
  });
});

describe('reference (REF-01)', () => {
  it('accepts the example and a placeholder flag', () => {
    expect(ReferenceSchema.safeParse(ref).success).toBe(true);
    expect(ReferenceSchema.safeParse({ ...ref, placeholder: true }).success).toBe(true);
  });
  it('requires a key and an rfc id', () => {
        expect(ReferenceSchema.safeParse(without(ref, 'key')).success).toBe(false);
        expect(ReferenceSchema.safeParse(without(ref, 'id')).success).toBe(false);
  });
});

describe('concept (CNT-01, CNT-05a)', () => {
  it('accepts the example', () => {
    expect(ConceptSchema.safeParse(concept).success).toBe(true);
  });
  it('rejects a commands field', () => {
    const r = ConceptSchema.safeParse({ ...concept, commands: ['ip route'] });
    expect(r.success).toBe(false);
  });
  it('rejects output and quirks fields', () => {
    expect(ConceptSchema.safeParse({ ...concept, output: 'x' }).success).toBe(false);
    expect(ConceptSchema.safeParse({ ...concept, quirks: [] }).success).toBe(false);
  });
  it('rejects difficulty 6 and an unknown track', () => {
    expect(ConceptSchema.safeParse({ ...concept, difficulty: 6 }).success).toBe(false);
    expect(ConceptSchema.safeParse({ ...concept, track: 'XYZ' }).success).toBe(false);
  });
});

describe('platform view (PLT-02a, PLT-03a)', () => {
  const view = { fixture: true, concept: 'net-default-gateway', platform: 'frr', release: 'FRR x on Debian 13', modes: ['exec'], references: [{ ...ref, placeholder: true }] };
  it('accepts frr and ios views', () => {
    expect(PlatformViewSchema.safeParse(view).success).toBe(true);
    expect(PlatformViewSchema.safeParse({ ...view, platform: 'ios' }).success).toBe(true);
  });
  it('rejects an unknown platform', () => {
    expect(PlatformViewSchema.safeParse({ ...view, platform: 'vyos' }).success).toBe(false);
  });
});

describe('card (PLT-03b, SRS-05)', () => {
  const recall = { id: 'card-gw-001', fixture: true, concept: 'net-default-gateway', type: 'predict-output', front: 'f', back: 'b', snippet: { lang: 'text', content: 'x' }, ref: 'man-ip-route' };
  it('a card with no platform parses as any', () => {
    const r = CardSchema.parse(recall);
    expect(r.platform).toBe('any');
  });
  it('accepts every schema platform and any', () => {
    for (const p of ['any', 'linux', 'frr', 'ios', 'junos', 'fortios']) {
      expect(CardSchema.safeParse({ ...recall, platform: p }).success).toBe(true);
    }
  });
  it('troubleshoot needs steps; others need front and back', () => {
    expect(CardSchema.safeParse({ id: 'c', concept: 'x', type: 'troubleshoot', steps: [{ prompt: 'p', reveal: 'r' }] }).success).toBe(true);
    expect(CardSchema.safeParse({ id: 'c', concept: 'x', type: 'troubleshoot' }).success).toBe(false);
    expect(CardSchema.safeParse({ id: 'c', concept: 'x', type: 'recall', front: 'f' }).success).toBe(false);
  });
});

describe('lab (LAB-01, LAB-06a, PLT-03b)', () => {
  it('accepts the Dead Air shape', () => {
    const r = LabSchema.safeParse(lab());
    expect(r.error?.issues).toBeUndefined();
    expect(r.success).toBe(true);
  });
  it('a node with no os fails', () => {
    const l = lab();
    delete (l.topology.nodes[0] as Record<string, unknown>).os;
    expect(LabSchema.safeParse(l).success).toBe(false);
  });
  it('a pool fault with no solution fails', () => {
    const l = lab();
    delete (l.fault_pool[1] as Record<string, unknown>).solution;
    expect(LabSchema.safeParse(l).success).toBe(false);
  });
  it('a pool fault with an empty solution fails', () => {
    const l = lab();
    l.fault_pool[1]!.solution = [];
    expect(LabSchema.safeParse(l).success).toBe(false);
  });
  it('default_fault must name a pool fault', () => {
    expect(LabSchema.safeParse({ ...lab(), default_fault: 'nope' }).success).toBe(false);
  });
  it('routing accepts only frr', () => {
    const l = lab();
    (l.topology.nodes[2] as Record<string, unknown>).routing = 'bird';
    expect(LabSchema.safeParse(l).success).toBe(false);
  });
});
