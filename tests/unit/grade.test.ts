import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { LabSchema } from '../../src/core/schema/index.ts';
import { buildNetwork } from '../../src/core/lab/build.ts';
import type { NetworkState } from '../../src/core/lab/model.ts';
import { evaluateObjectives, reachable } from '../../src/core/lab/grade.ts';
import { createLabRuntime, type SimEvent } from '../../src/core/lab/runtime.ts';

const dead = LabSchema.parse(parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../fixtures/labs/dead-air.yaml'), 'utf8')));

// Model-level equivalents of each fault's solution script. The scripts themselves are replayed in T28.
const fixes: Record<string, (n: NetworkState) => void> = {
  'no-default-route': (n) => { n.nodes.ws1!.routes.push({ dst: 'default', via: '10.0.1.1' }); },
  'wrong-gateway': (n) => { n.nodes.ws1!.routes = [{ dst: 'default', via: '10.0.1.1' }]; },
  'gw-iface-shutdown': (n) => { n.nodes.gw!.interfaces.find((i) => i.name === 'eth1')!.admin = 'up'; },
  'gw-forwarding-off': (n) => { n.nodes.gw!.ipForwarding = true; },
};
const met = (r: { id: string; met: boolean }[]) => Object.fromEntries(r.map((x) => [x.id, x.met]));
const evs: SimEvent[] = [
  { t: 'command_run', tick: 1, node: 'ws1', driver: 'linux', command: 'ip route' },
  { t: 'command_run', tick: 2, node: 'gw', driver: 'frr', command: 'show ip route' },
];

describe('objective evaluator (LAB-03)', () => {
  for (const f of dead.fault_pool) {
    it(`state objective flips when the ${f.id} fix is applied`, () => {
      const net = buildNetwork(dead, { faults: [f.id] });
      expect(met(evaluateObjectives({ def: dead, net, events: [], answers: {} })).o4).toBe(false);
      fixes[f.id]!(net);
      expect(met(evaluateObjectives({ def: dead, net, events: [], answers: {} })).o4).toBe(true);
    });
  }
  it('observation objectives are met by matching command_run events only', () => {
    const net = buildNetwork(dead);
    expect(met(evaluateObjectives({ def: dead, net, events: [], answers: {} }))).toMatchObject({ o1: false, o2: false });
    expect(met(evaluateObjectives({ def: dead, net, events: evs.slice(0, 1), answers: {} }))).toMatchObject({ o1: true, o2: false });
    expect(met(evaluateObjectives({ def: dead, net, events: evs, answers: {} }))).toMatchObject({ o1: true, o2: true });
    // right command, wrong driver
    const wrong: SimEvent[] = [{ t: 'command_run', tick: 1, node: 'gw', driver: 'linux', command: 'show ip route' }];
    expect(met(evaluateObjectives({ def: dead, net, events: wrong, answers: {} })).o2).toBe(false);
  });
  it('the question objective uses the active fault and the 0-based answer key', () => {
    const net = buildNetwork(dead, { faults: ['no-default-route'] });
    expect(met(evaluateObjectives({ def: dead, net, events: [], answers: {} })).o3).toBe(false);
    expect(met(evaluateObjectives({ def: dead, net, events: [], answers: { o3: 0 } })).o3).toBe(false);
    expect(met(evaluateObjectives({ def: dead, net, events: [], answers: { o3: 1 } })).o3).toBe(true);
  });
  it('reachable() runs the engine without changing state', () => {
    const net = buildNetwork(dead, { faults: [] });
    const before = JSON.stringify(net);
    expect(reachable(net, 'ws1', '10.0.2.20')).toBe(true);
    expect(JSON.stringify(net)).toBe(before);
  });
  it('evaluating leaves the snapshot unchanged', () => {
    const rt = createLabRuntime();
    rt.load(dead);
    const before = JSON.stringify(rt.snapshot());
    rt.evaluate();
    expect(JSON.stringify(rt.snapshot())).toBe(before);
  });
});

describe('runtime evaluate (LAB-03)', () => {
  it('typing an objective text into the terminal leaves it unmet', () => {
    const rt = createLabRuntime();
    rt.load(dead);
    const s = rt.openSession('ws1');
    rt.exec(s, 'Look at the routing table on ws1');
    rt.exec(s, 'ws1 can reach fs1');
    const m = met(rt.evaluate());
    expect(m.o1).toBe(false);
    expect(m.o4).toBe(false);
  });
  it('answering the question flips it, reset clears answers and events', () => {
    const rt = createLabRuntime();
    rt.load(dead);
    rt.answer('o3', 1);
    expect(met(rt.evaluate()).o3).toBe(true);
    rt.reset();
    expect(met(rt.evaluate()).o3).toBe(false);
  });
  it('a recognized command in the terminal is recorded as an event', () => {
    const rt = createLabRuntime();
    rt.load(dead);
    const s = rt.openSession('gw');
    rt.exec(s, 'hostname');
    expect(rt.events().filter((e) => e.t === 'command_run')).toHaveLength(1);
  });
});
