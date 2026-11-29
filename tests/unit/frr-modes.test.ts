import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { LabSchema } from '../../src/core/schema/index.ts';
import { createLabRuntime } from '../../src/core/lab/runtime.ts';
import { loadGolden, pinned } from '../golden/load.ts';

const root = path.resolve(import.meta.dirname, '../..');
const dead = LabSchema.parse(parse(fs.readFileSync(path.join(root, 'fixtures/labs/dead-air.yaml'), 'utf8')));

function gw() {
  const rt = createLabRuntime();
  rt.load(dead);
  const s = rt.openSession('gw');
  return { rt, s, run: (l: string) => rt.exec(s, l), prompt: () => rt.prompt(s) };
}

describe('FRR modes and prompts (PLT-04a)', () => {
  const golden = loadGolden(path.join(root, 'tests/golden/frr/prompts.txt'));
  const expected = Object.fromEntries(golden.expected.split('\n').filter(Boolean).map((l) => l.split('|') as [string, string]));

  it('the golden file is unverified and names the pinned release', () => {
    expect(golden.status).toBe('unverified');
    expect(golden.release).toContain(pinned(root)['frr']!);
  });

  it('prompts match the golden file for each mode', () => {
    const t = gw();
    t.run('vtysh');
    expect(t.prompt()).toBe(expected['exec']);
    t.run('configure terminal');
    expect(t.prompt()).toBe(expected['config']);
    t.run('interface eth1');
    expect(t.prompt()).toBe(expected['config-if']);
  });

  it('vtysh from the Linux shell changes the prompt, exit returns to the shell', () => {
    const t = gw();
    expect(t.prompt()).toBe('root@gw1:~# ');
    t.run('vtysh');
    expect(t.prompt()).toBe('gw1# ');
    t.run('exit');
    expect(t.prompt()).toBe('root@gw1:~# ');
  });

  it('exit moves up one mode', () => {
    const t = gw();
    t.run('vtysh'); t.run('configure terminal'); t.run('interface eth1');
    t.run('exit');
    expect(t.prompt()).toBe(expected['config']);
    t.run('exit');
    expect(t.prompt()).toBe(expected['exec']);
  });

  it('end returns to exec from any configuration mode', () => {
    const t = gw();
    t.run('vtysh'); t.run('configure terminal'); t.run('interface eth1');
    t.run('end');
    expect(t.prompt()).toBe(expected['exec']);
    t.run('configure terminal');
    t.run('end');
    expect(t.prompt()).toBe(expected['exec']);
  });

  it('exit from exec returns to the Linux shell', () => {
    const t = gw();
    t.run('vtysh'); t.run('configure terminal'); t.run('end');
    t.run('exit');
    expect(t.prompt()).toBe('root@gw1:~# ');
  });

  it('reset returns the terminal to the Linux shell', () => {
    const t = gw();
    t.run('vtysh'); t.run('configure terminal');
    t.rt.reset();
    expect(t.prompt()).toBe('root@gw1:~# ');
  });

  it('a mode change emits a command_run event with the frr driver', () => {
    const t = gw();
    t.run('vtysh');
    t.run('configure terminal');
    expect(t.rt.events().filter((e) => e.t === 'command_run').map((e) => `${(e as { driver: string }).driver}:${(e as { command: string }).command}`))
      .toEqual(['linux:vtysh', 'frr:configure terminal']);
  });

  it('interface on a name the node lacks keeps the mode and prints a message', () => {
    const t = gw();
    t.run('vtysh'); t.run('configure terminal');
    const r = t.run('interface eth9');
    expect(r.stderr + r.stdout).toContain('eth9');
    expect(t.prompt()).toBe(expected['config']);
  });
});
