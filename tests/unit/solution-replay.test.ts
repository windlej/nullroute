import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { LabSchema, type Lab } from '../../src/core/schema/index.ts';
import { replayLab, replayFault } from '../../scripts/solution-replay.ts';

const root = path.resolve(import.meta.dirname, '../..');
const dead: Lab = LabSchema.parse(parse(fs.readFileSync(path.join(root, 'fixtures/labs/dead-air.yaml'), 'utf8')));
const clone = (): Lab => structuredClone(dead);

describe('solution replay (LAB-06)', () => {
  it('every fault in the Dead Air pool is fixed by its own solution', () => {
    const results = replayLab(dead);
    expect(results.map((r) => r.fault)).toEqual(dead.fault_pool.map((f) => f.id));
    for (const r of results) expect(r.problems, r.fault).toEqual([]);
  });

  it('a fault that breaks nothing fails the replay', () => {
    const lab = clone();
    lab.fault_pool[0]!.apply = { node: 'ws1', set_ip_forwarding: true };
    expect(replayFault(lab, lab.fault_pool[0]!).problems.join('\n')).toMatch(/objective o4 is already met before the solution/);
  });

  it('a solution that points at the wrong gateway fails the replay', () => {
    const lab = clone();
    lab.fault_pool[0]!.solution = [{ node: 'ws1', run: 'ip route add default via 10.0.1.99' }];
    expect(replayFault(lab, lab.fault_pool[0]!).problems.join('\n')).toMatch(/objective o4 is not met after the solution/);
  });

  it('a solution that stops early on the gateway fails the replay', () => {
    const lab = clone();
    const f = lab.fault_pool.find((x) => x.id === 'gw-iface-shutdown')!;
    f.solution = f.solution.slice(0, 2);
    expect(replayFault(lab, f).problems.join('\n')).toMatch(/objective o4 is not met/);
  });

  it('a solution step that the simulator does not support fails the replay', () => {
    const lab = clone();
    lab.fault_pool[0]!.solution = [{ node: 'ws1', run: 'systemctl restart networking' }, ...lab.fault_pool[0]!.solution];
    expect(replayFault(lab, lab.fault_pool[0]!).problems.join('\n')).toMatch(/step 1 .*not simulated/);
  });

  it('a wrong answer key fails the replay', () => {
    const lab = clone();
    lab.fault_pool[0]!.question.answer = 9;
    // The key is the author's answer; a key outside the choices cannot be chosen.
    expect(replayFault(lab, lab.fault_pool[0]!).problems.join('\n')).toMatch(/answer 9 is not one of the 3 choices/);
  });

  it('a solution step naming an unknown node fails the replay', () => {
    const lab = clone();
    lab.fault_pool[0]!.solution = [{ node: 'nope', run: 'ip route' }];
    expect(replayFault(lab, lab.fault_pool[0]!).problems.join('\n')).toMatch(/unknown node "nope"/);
  });
});
