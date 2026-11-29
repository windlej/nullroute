import { describe, it, expect, vi, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { LabSchema } from '../../src/core/schema/index.ts';
import { createLabRuntime, type SimEvent } from '../../src/core/lab/runtime.ts';
import { STEPS_PER_SECOND, hopsOf, layoutLab, playHops, traceRows } from '../../src/scene/packets.ts';
import { SPARK_STEPS_PER_SECOND } from '../../src/scene/sparks.ts';

const dead = LabSchema.parse(parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../fixtures/labs/dead-air.yaml'), 'utf8')));
afterEach(() => vi.useRealTimers());

function pingEvents(): { rt: ReturnType<typeof createLabRuntime>; events: SimEvent[] } {
  const rt = createLabRuntime();
  rt.load(dead);
  const s = rt.openSession('ws1');
  rt.exec(s, 'ip route add default via 10.0.1.1');
  const before = rt.events().length;
  rt.exec(s, 'ping -c 1 10.0.2.20');
  return { rt, events: rt.events().slice(before) };
}

describe('lab layout (LAB-07, LAB-08)', () => {
  it('places every node once, deterministically, with distinct positions', () => {
    const rt = createLabRuntime();
    rt.load(dead);
    const a = layoutLab(rt.snapshot());
    const b = layoutLab(rt.snapshot());
    expect(a).toEqual(b);
    expect(a.nodes.map((n) => n.id).sort()).toEqual(['fs1', 'gw', 'sw1', 'sw2', 'ws1']);
    expect(new Set(a.nodes.map((n) => `${n.x},${n.z}`)).size).toBe(5);
    expect(a.links.length).toBe(4);
  });
  it('lays a chain out left to right', () => {
    const rt = createLabRuntime();
    rt.load(dead);
    const l = layoutLab(rt.snapshot());
    const x = (id: string) => l.nodes.find((n) => n.id === id)!.x;
    expect(x('ws1')).toBeLessThan(x('sw1'));
    expect(x('sw1')).toBeLessThan(x('gw'));
    expect(x('gw')).toBeLessThan(x('sw2'));
    expect(x('sw2')).toBeLessThan(x('fs1'));
  });
});

describe('packet events to hops and trace rows (LAB-07, LAB-08)', () => {
  it('a ping produces icmp hops from ws1 through sw1 and gw to fs1', () => {
    const { events } = pingEvents();
    const icmp = hopsOf(events).filter((h) => h.kind === 'icmp').map((h) => `${h.from}>${h.to}`);
    expect(icmp.slice(0, 4)).toEqual(['ws1>sw1', 'sw1>gw', 'gw>sw2', 'sw2>fs1']);
  });
  it('trace rows list hops in order and drops with their reason', () => {
    const rt = createLabRuntime();
    rt.load(dead);
    const s = rt.openSession('ws1');
    rt.exec(s, 'ping -c 1 10.0.2.20');
    const rows = traceRows(rt.events());
    expect(rows).toEqual([{ kind: 'drop', at: 'ws1', reason: 'no_route' }]);
  });
  it('hop rows carry kind, from, and to', () => {
    const { events } = pingEvents();
    expect(traceRows(events)[0]).toMatchObject({ kind: 'hop', from: expect.any(String), to: expect.any(String), proto: expect.any(String) });
  });
});

describe('hop playback (LAB-07, A11Y-03)', () => {
  it('steps at no more than three per second, in order, then finishes', () => {
    expect(STEPS_PER_SECOND).toBe(SPARK_STEPS_PER_SECOND);
    vi.useFakeTimers();
    const seen: string[] = [];
    let done = false;
    playHops([{ from: 'a', to: 'b', kind: 'icmp' }, { from: 'b', to: 'c', kind: 'icmp' }, { from: 'c', to: 'd', kind: 'icmp' }], (h) => seen.push(`${h.from}>${h.to}`), () => { done = true; });
    expect(seen).toEqual(['a>b']);
    vi.advanceTimersByTime(Math.ceil(1000 / STEPS_PER_SECOND) * 2);
    expect(seen).toEqual(['a>b', 'b>c', 'c>d']);
    expect(done).toBe(false);
    vi.advanceTimersByTime(Math.ceil(1000 / STEPS_PER_SECOND));
    expect(done).toBe(true);
  });
  it('cancel stops the steps', () => {
    vi.useFakeTimers();
    const seen: string[] = [];
    const cancel = playHops([{ from: 'a', to: 'b', kind: 'arp' }, { from: 'b', to: 'c', kind: 'arp' }], (h) => seen.push(h.to), () => undefined);
    cancel();
    vi.advanceTimersByTime(5000);
    expect(seen).toEqual(['b']);
  });
  it('an empty hop list finishes at once', () => {
    let done = false;
    playHops([], () => undefined, () => { done = true; });
    expect(done).toBe(true);
  });
});
