import { describe, it, expect } from 'vitest';
import { ESLint } from 'eslint';
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { LabSchema, type Lab } from '../../src/core/schema/index.ts';
import { createLabRuntime, type SimEvent } from '../../src/core/lab/runtime.ts';

const root = path.resolve(import.meta.dirname, '../..');
const dead: Lab = LabSchema.parse(parse(fs.readFileSync(path.join(root, 'fixtures/labs/dead-air.yaml'), 'utf8')));

function runtime() {
  const rt = createLabRuntime();
  rt.load(dead);
  return rt;
}

describe('LabRuntime nodes and sessions (PLT-03c, LAB-07)', () => {
  it('lists nodes with hostname, shell, and routing', () => {
    expect(runtime().nodes().find((n) => n.id === 'gw')).toEqual({ id: 'gw', hostname: 'gw1', shell: true, routing: 'frr' });
    expect(runtime().nodes().find((n) => n.id === 'ws1')).toMatchObject({ shell: true });
  });
  it('a line on a Linux node runs through the Linux driver', () => {
    const rt = runtime();
    const s = rt.openSession('ws1');
    const r = rt.exec(s, 'hostname');
    expect(r).toMatchObject({ stdout: 'ws1\n', exitCode: 0 });
    expect(rt.prompt(s)).toMatch(/ws1/);
  });
  it('vtysh on gw switches the session to the FRR stub and exit switches back', () => {
    const rt = runtime();
    const s = rt.openSession('gw');
    const linuxPrompt = rt.prompt(s);
    rt.exec(s, 'vtysh');
    const frrPrompt = rt.prompt(s);
    expect(frrPrompt).not.toBe(linuxPrompt);
    expect(frrPrompt).toContain('gw1');
    // the FRR stub is the one answering
    expect(rt.exec(s, 'hostname').stdout).not.toBe('gw1\n');
    rt.exec(s, 'exit');
    expect(rt.prompt(s)).toBe(linuxPrompt);
    expect(rt.exec(s, 'hostname').stdout).toBe('gw1\n');
  });
  it('vtysh on a node without routing: frr is not found', () => {
    const rt = runtime();
    const s = rt.openSession('ws1');
    expect(rt.exec(s, 'vtysh').exitCode).not.toBe(0);
    expect(rt.prompt(s)).toMatch(/ws1/);
  });
  it('two sessions on gw keep separate modes', () => {
    const rt = runtime();
    const a = rt.openSession('gw');
    const b = rt.openSession('gw');
    rt.exec(a, 'vtysh');
    expect(rt.prompt(a)).not.toBe(rt.prompt(b));
    expect(rt.exec(b, 'hostname').stdout).toBe('gw1\n');
  });
  it('reset clears every session back to the shell', () => {
    const rt = runtime();
    const s = rt.openSession('gw');
    const linuxPrompt = rt.prompt(s);
    rt.exec(s, 'vtysh');
    rt.reset();
    expect(rt.prompt(s)).toBe(linuxPrompt);
  });
  it('exec on an unknown session or a node with no shell throws', () => {
    const rt = runtime();
    expect(() => rt.exec('nope', 'hostname')).toThrow(/session/);
    expect(() => rt.openSession('sw1')).toThrow(/no shell/);
    expect(() => rt.openSession('ghost')).toThrow(/ghost/);
  });
  it('emits a command_run event with node and driver for a recognized command', () => {
    const rt = runtime();
    const seen: SimEvent[] = [];
    rt.subscribe((e) => seen.push(e));
    const s = rt.openSession('gw');
    rt.exec(s, 'hostname');
    rt.exec(s, 'vtysh');
    expect(seen.filter((e) => e.t === 'command_run')).toMatchObject([
      { node: 'gw', driver: 'linux', command: 'hostname' },
      { node: 'gw', driver: 'linux', command: 'vtysh' },
    ]);
  });
  it('snapshot returns a copy; changing it does not change the runtime', () => {
    const rt = runtime();
    const snap = rt.snapshot();
    snap.nodes.ws1!.routes = [{ dst: 'default', via: '1.1.1.1' }];
    expect(rt.snapshot().nodes.ws1!.routes).toEqual([]);
  });
  it('load applies the default fault; a given fault list overrides it', () => {
    const rt = createLabRuntime();
    rt.load(dead);
    expect(rt.snapshot().activeFaults).toEqual(['no-default-route']);
    rt.load(dead, { faults: ['wrong-gateway'] });
    expect(rt.snapshot().activeFaults).toEqual(['wrong-gateway']);
  });
});

describe('lab import boundary (LAB-07)', () => {
  async function lint(rel: string): Promise<string[]> {
    const [res] = await new ESLint({ cwd: root }).lintFiles([path.join(root, rel)]);
    return (res?.messages ?? []).map((m) => `${m.ruleId}: ${m.message}`);
  }
  it('fails when ui imports a core/lab module other than runtime', async () => {
    expect((await lint('tests/fixtures/lint/ui/imports-lab-internal.ts')).join()).toMatch(/runtime\.ts/);
  });
  it('fails when scene imports a core/lab module other than runtime', async () => {
    expect((await lint('tests/fixtures/lint/scene/imports-lab-internal.ts')).join()).toMatch(/runtime\.ts/);
  });
  it('passes when ui and scene import the runtime module', async () => {
    expect(await lint('tests/fixtures/lint/ui/imports-runtime.ts')).toEqual([]);
    expect(await lint('tests/fixtures/lint/scene/imports-runtime.ts')).toEqual([]);
  });
});
