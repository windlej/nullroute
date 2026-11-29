import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { LabSchema } from '../../src/core/schema/index.ts';
import { createLabRuntime } from '../../src/core/lab/runtime.ts';
import { goldenFiles, loadGolden, pinned } from '../golden/load.ts';
import { maskTiming } from '../golden/mask.ts';

const root = path.resolve(import.meta.dirname, '../..');
const dead = LabSchema.parse(parse(fs.readFileSync(path.join(root, 'fixtures/labs/dead-air.yaml'), 'utf8')));
const files = goldenFiles(path.join(root, 'tests/golden/frr'));
const versions = pinned(root);

function start(faults?: string[], node = 'gw') {
  const rt = createLabRuntime();
  rt.load(dead, faults ? { faults } : undefined);
  const s = rt.openSession(node);
  return { rt, s, run: (l: string) => rt.exec(s, l) };
}

describe('FRR tier 1 golden files (PLT-03c, PLT-04a)', () => {
  it('there are golden files for show ip route, show interface, and show running-config', () => {
    const names = files.map((f) => path.basename(f));
    for (const p of ['show-ip-route', 'show-interface', 'show-running-config', 'write-memory']) expect(names.some((n) => n.startsWith(p))).toBe(true);
  });
  for (const file of files) {
    const g = loadGolden(file);
    describe(path.basename(file), () => {
      it('is unverified with the pinned release and a capture date', () => {
        expect(g.status).toBe('unverified');
        expect(g.release).toContain(versions['frr']!);
        expect(g.captureDate).toBe(versions['captured']);
      });
      it('simulator output matches after masking', () => {
        const t = start(g.faults.length ? g.faults : undefined, g.node);
        for (const line of g.setup) t.run(line);
        const r = t.run(g.command);
        expect(maskTiming(r.stdout + r.stderr)).toBe(maskTiming(g.expected));
      });
    });
  }
});

describe('FRR tier 1 on shared node state (PLT-03c)', () => {
  it('a route added with ip route in the shell appears in show ip route as a kernel route', () => {
    const t = start();
    t.run('ip route add 10.9.0.0/24 via 10.0.2.20');
    t.run('vtysh');
    expect(t.run('show ip route').stdout).toMatch(/^K>\* 10\.9\.0\.0\/24 \[0\/0\] via 10\.0\.2\.20, eth1,/m);
  });
  it('a static route added in vtysh appears in ip route as proto static', () => {
    const t = start();
    t.run('vtysh'); t.run('configure terminal'); t.run('ip route 10.8.0.0/24 10.0.2.20'); t.run('end'); t.run('exit');
    expect(t.run('ip route').stdout).toContain('10.8.0.0/24 via 10.0.2.20 dev eth1 proto static');
  });
  it('an address set in vtysh shows in ip addr, and shutdown shows in ip link', () => {
    const t = start();
    t.run('vtysh'); t.run('configure terminal'); t.run('interface eth1');
    t.run('no ip address 10.0.2.1/24'); t.run('ip address 10.0.3.1/24'); t.run('shutdown'); t.run('end'); t.run('exit');
    expect(t.run('ip addr show dev eth1').stdout).toContain('inet 10.0.3.1/24');
    expect(t.run('ip link show eth1').stdout).toContain('state DOWN');
  });
  it('ip link set down in the shell shows in show interface', () => {
    const t = start();
    t.run('ip link set eth1 down'); t.run('vtysh');
    expect(t.run('show interface eth1').stdout).toContain('Interface eth1 is down');
  });
  it('the Dead Air gateway faults are fixed through vtysh and ws1 can reach fs1 again', () => {
    for (const [fault, fix] of [['gw-iface-shutdown', ['configure terminal', 'interface eth1', 'no shutdown']], ['gw-forwarding-off', ['configure terminal', 'ip forwarding']]] as const) {
      const gw = start([fault]);
      gw.run('vtysh');
      for (const l of fix) gw.run(l);
      const ws = gw.rt.openSession('ws1');
      gw.rt.exec(ws, 'ip route add default via 10.0.1.1');
      expect(gw.rt.exec(ws, 'ping -c 1 10.0.2.20').exitCode, fault).toBe(0);
    }
  });
  it('show ip route emits a command_run event with the frr driver, and abbreviations use the canonical name', () => {
    const t = start();
    t.run('vtysh'); t.run('sh ip ro');
    expect(t.rt.events()).toContainEqual(expect.objectContaining({ t: 'command_run', node: 'gw', driver: 'frr', command: 'show ip route' }));
  });
  it('a configuration command changes state and emits state_changed', () => {
    const t = start();
    t.run('vtysh'); t.run('configure terminal'); t.run('no ip forwarding');
    expect(t.rt.snapshot().nodes['gw']!.ipForwarding).toBe(false);
    expect(t.rt.events().some((e) => e.t === 'state_changed')).toBe(true);
  });
  it('description with several words is kept whole', () => {
    const t = start();
    t.run('vtysh'); t.run('configure terminal'); t.run('interface eth0'); t.run('description to the core switch');
    expect(t.rt.snapshot().nodes['gw']!.interfaces[0]!.description).toBe('to the core switch');
  });
  it('write memory prints the not-simulated line', () => {
    const t = start();
    t.run('vtysh');
    expect(t.run('write memory').stderr).toBe("nullroute: vtysh: command 'write memory' is not simulated (see /help/supported)\n");
  });
});
