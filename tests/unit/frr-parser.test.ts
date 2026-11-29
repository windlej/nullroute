import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { LabSchema } from '../../src/core/schema/index.ts';
import { createLabRuntime } from '../../src/core/lab/runtime.ts';
import { resolve } from '../../src/core/lab/drivers/frr/tree.ts';
import { trees } from '../../src/core/lab/drivers/frr/tree-data/index.ts';
import { loadGolden, pinned } from '../golden/load.ts';

const root = path.resolve(import.meta.dirname, '../..');
const dead = LabSchema.parse(parse(fs.readFileSync(path.join(root, 'fixtures/labs/dead-air.yaml'), 'utf8')));
const versions = pinned(root);

function inMode(mode: string) {
  const rt = createLabRuntime();
  rt.load(dead);
  const s = rt.openSession('gw');
  rt.exec(s, 'vtysh');
  if (mode !== 'exec') rt.exec(s, 'configure terminal');
  if (mode === 'config-if') rt.exec(s, 'interface eth1');
  return (line: string) => { const r = rt.exec(s, line); return r.stdout + r.stderr; };
}

describe('FRR keyword tree (PLT-04b)', () => {
  it('sh ip ro resolves to show ip route', () => {
    const r = resolve(trees.exec, 'sh ip ro');
    expect(r).toMatchObject({ kind: 'ok', canonical: 'show ip route', simulated: true });
  });
  it('arguments are kept and left out of the canonical name', () => {
    expect(resolve(trees.exec, 'show interface eth0')).toMatchObject({ kind: 'ok', canonical: 'show interface', args: ['eth0'] });
    expect(resolve(trees['config-if'], 'des some text here')).toMatchObject({ kind: 'ok', canonical: 'description', args: ['some text here'] });
    expect(resolve(trees.config, 'ip route 0.0.0.0/0 10.0.1.1')).toMatchObject({ kind: 'ok', canonical: 'ip route', args: ['0.0.0.0/0', '10.0.1.1'] });
  });
  it('a bad address argument is unknown, not accepted', () => {
    expect(resolve(trees.config, 'ip route 10.0.0.0/33 10.0.1.1').kind).toBe('unknown');
    expect(resolve(trees.config, 'ip route 10.0.0.0/24 999.0.0.1').kind).toBe('unknown');
  });
  it('every tier 1 keyword of the slice is in a tree and simulated', () => {
    for (const [mode, line] of [
      ['exec', 'configure terminal'], ['exec', 'show ip route'], ['exec', 'show interface'], ['exec', 'show running-config'],
      ['config', 'interface eth0'], ['config', 'ip route 0.0.0.0/0 10.0.1.1'], ['config', 'no ip route 0.0.0.0/0 10.0.1.1'],
      ['config', 'ip forwarding'], ['config', 'no ip forwarding'], ['config', 'hostname r1'],
      ['config-if', 'ip address 10.0.1.1/24'], ['config-if', 'shutdown'], ['config-if', 'no shutdown'], ['config-if', 'description x'],
    ] as const) {
      expect(resolve(trees[mode], line), `${mode}: ${line}`).toMatchObject({ kind: 'ok', simulated: true });
    }
  });
  it('write memory is in the tree and not simulated', () => {
    expect(resolve(trees.exec, 'write memory')).toMatchObject({ kind: 'ok', simulated: false });
  });
  it('every tree-data file is unverified and names the pinned release', () => {
    for (const t of Object.values(trees)) {
      expect(t.meta.status).toBe('unverified');
      expect(t.meta.release).toContain(versions['frr']!);
      expect(t.meta.captureDate).toBe(versions['captured']);
    }
  });
});

describe('FRR messages (PLT-04c, LAB-02)', () => {
  const golden = loadGolden(path.join(root, 'tests/golden/frr/errors.txt'));
  const cases: { mode: string; line: string; unverified: boolean; expected: string }[] = [];
  for (const row of golden.expected.split('\n')) {
    const m = /^@ (\S+) \| (.*) \| (unverified)$/.exec(row);
    if (m) cases.push({ mode: m[1]!, line: m[2]!, unverified: true, expected: '' });
    else if (row !== '' && cases.length) cases[cases.length - 1]!.expected += `${row}\n`;
  }
  it('the golden file is unverified, names the pinned release, and every case is marked unverified', () => {
    expect(golden.status).toBe('unverified');
    expect(golden.release).toContain(versions['frr']!);
    expect(cases.length).toBeGreaterThanOrEqual(10);
    expect(cases.every((c) => c.unverified)).toBe(true);
  });
  it('has one case each for unknown, incomplete, ambiguous, and not simulated', () => {
    const all = cases.map((c) => c.expected).join('');
    for (const needle of ['% Unknown command:', '% Command incomplete.', '% Ambiguous command.', 'is not simulated']) expect(all).toContain(needle);
  });
  for (const c of cases) {
    it(`${c.mode}: ${c.line}`, () => {
      expect(inMode(c.mode)(c.line)).toBe(c.expected);
    });
  }
  it('an error leaves the mode and emits no command_run event', () => {
    const rt = createLabRuntime();
    rt.load(dead);
    const s = rt.openSession('gw');
    rt.exec(s, 'vtysh');
    const before = rt.events().length;
    rt.exec(s, 'show foo');
    expect(rt.events().length).toBe(before);
    expect(rt.prompt(s)).toBe('gw1# ');
  });
  it('abbreviations work for mode commands', () => {
    const rt = createLabRuntime();
    rt.load(dead);
    const s = rt.openSession('gw');
    rt.exec(s, 'vtysh'); rt.exec(s, 'conf t'); rt.exec(s, 'int eth1');
    expect(rt.prompt(s)).toBe('gw1(config-if)# ');
    rt.exec(s, 'en');
    expect(rt.prompt(s)).toBe('gw1# ');
  });
  it('do runs an exec command from a configuration mode', () => {
    const out = inMode('config')('do show ip route');
    expect(out).not.toContain('Unknown');
  });
});
