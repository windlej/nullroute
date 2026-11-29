// Replays every fault's solution script against its fault and checks the lab's objectives (LAB-06, T28).
// A fault fails the replay when: a state objective is already met before the solution, a solution step prints an error
// or a not-simulated line, a state or question objective is unmet after the solution, or an observation objective
// cannot be met by running its asserted command. Run: node scripts/solution-replay.ts
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLabRuntime, type LabDefinition, type LabRuntime, type SessionId } from '../src/core/lab/runtime.ts';
import { buildContent } from './build-content.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
type Fault = LabDefinition['fault_pool'][number];

export interface ReplayResult { lab: string; fault: string; problems: string[] }

class Terms {
  private readonly open = new Map<string, { id: SessionId; vtysh: boolean }>();
  private readonly rt: LabRuntime;
  constructor(rt: LabRuntime) { this.rt = rt; }

  run(node: string, platform: string, line: string, fromExec = false) {
    if (platform !== 'linux' && platform !== 'frr') throw new Error(`platform "${platform}" has no driver`);
    let t = this.open.get(node);
    if (!t) { t = { id: this.rt.openSession(node), vtysh: false }; this.open.set(node, t); }
    if (platform === 'frr' && !t.vtysh) { this.rt.exec(t.id, 'vtysh'); t.vtysh = true; }
    if (platform === 'linux' && t.vtysh) { this.rt.exec(t.id, 'end'); this.rt.exec(t.id, 'exit'); t.vtysh = false; }
    if (fromExec && t.vtysh && this.rt.prompt(t.id).includes('(config')) this.rt.exec(t.id, 'end');
    return this.rt.exec(t.id, line);
  }
}

export function replayFault(lab: LabDefinition, fault: Fault): ReplayResult {
  const problems: string[] = [];
  const result = (): ReplayResult => ({ lab: lab.id, fault: fault.id, problems });
  const rt = createLabRuntime();
  rt.load(lab, { faults: [fault.id] });
  const terms = new Terms(rt);

  const stateIds = lab.objectives.filter((o) => o.kind === 'state').map((o) => o.id);
  for (const r of rt.evaluate()) {
    if (stateIds.includes(r.id) && r.met) problems.push(`objective ${r.id} is already met before the solution`);
  }
  if (fault.question.answer >= fault.question.choices.length) {
    problems.push(`answer ${fault.question.answer} is not one of the ${fault.question.choices.length} choices`);
  }

  fault.solution.forEach((step, i) => {
    const label = `step ${i + 1} (${step.node} ${step.platform ?? 'linux'}: ${step.run})`;
    try {
      const r = terms.run(step.node, step.platform ?? 'linux', step.run);
      if (r.exitCode !== 0 || r.stderr) problems.push(`${label} failed: ${(r.stderr || r.stdout).trim()}`);
    } catch (e) {
      problems.push(`${label} failed: ${(e as Error).message}`);
    }
  });

  for (const o of lab.objectives) {
    if (o.kind === 'question') rt.answer(o.id, (o.from_fault ? fault.question : o.question)?.answer ?? -1);
    if (o.kind === 'observation') {
      try { terms.run(o.assert.node, o.assert.platform, o.assert.command, true); } catch (e) {
        problems.push(`observation ${o.id} cannot run "${o.assert.command}": ${(e as Error).message}`);
      }
    }
  }
  for (const r of rt.evaluate()) if (!r.met) problems.push(`objective ${r.id} is not met after the solution`);
  return result();
}

export function replayLab(lab: LabDefinition): ReplayResult[] {
  return lab.fault_pool.map((f) => replayFault(lab, f));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const repo = path.resolve(here, '..');
  const res = buildContent({ roots: [path.join(repo, 'content'), path.join(repo, 'fixtures')] });
  if (res.errors.length || !res.bundle) { console.error(res.errors.join('\n')); process.exit(1); }
  let failed = 0;
  for (const lab of res.bundle.labs) {
    for (const r of replayLab(lab)) {
      console.log(`${r.problems.length ? 'FAIL' : 'ok  '} ${r.lab} / ${r.fault}`);
      for (const p of r.problems) console.log(`     ${p}`);
      failed += r.problems.length ? 1 : 0;
    }
  }
  console.log(`solution replay: ${res.bundle.labs.length} labs, ${failed} failing`);
  if (failed) process.exit(1);
}
