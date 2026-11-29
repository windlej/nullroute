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
const files = goldenFiles(path.join(root, 'tests/golden/linux'));
const versions = pinned(root);

function run(g: ReturnType<typeof loadGolden>): string {
  const rt = createLabRuntime();
  rt.load(dead, g.faults.length ? { faults: g.faults } : undefined);
  const s = rt.openSession(g.node);
  for (const line of g.setup) rt.exec(s, line);
  const r = rt.exec(s, g.command);
  return r.stdout + r.stderr;
}

describe('Linux tier 1 golden files (LAB-02)', () => {
  it('there are golden files for ip addr, ip link, ip route, ip neigh, and ping', () => {
    const names = files.map((f) => path.basename(f));
    for (const p of ['ip-addr', 'ip-link', 'ip-route', 'ip-neigh', 'ping']) expect(names.some((n) => n.startsWith(p))).toBe(true);
  });

  it('masking replaces RTT values, the rtt line, and elapsed time only', () => {
    const t = 'x ttl=63 time=0.412 ms\n3 packets transmitted, 3 received, 0% packet loss, time 2047ms\nrtt min/avg/max/mdev = 0.1/0.2/0.3/0.0 ms\n';
    expect(maskTiming(t)).toBe('x ttl=63 time=<T> ms\n3 packets transmitted, 3 received, 0% packet loss, time <T>\nrtt <masked>\n');
  });

  for (const file of files) {
    const g = loadGolden(file);
    describe(path.basename(file), () => {
      it('is marked unverified with the pinned release and a capture date', () => {
        expect(g.status).toBe('unverified');
        const pkg = g.release.split(' ')[0]!;
        expect(g.release).toContain(versions[pkg]!);
        expect(g.captureDate).toBe(versions['captured']);
      });
      it('simulator output matches after masking', () => {
        expect(maskTiming(run(g))).toBe(maskTiming(g.expected));
      });
    });
  }
});

describe('Linux tier 1 behavior beyond the golden files (LAB-02)', () => {
  const sess = (faults?: string[]) => {
    const rt = createLabRuntime();
    rt.load(dead, faults ? { faults } : undefined);
    const s = rt.openSession('ws1');
    return { rt, run: (l: string) => rt.exec(s, l) };
  };
  it('emits canonical command_run events for ip subcommands', () => {
    const { rt, run } = sess();
    run('ip route'); run('ip a'); run('ip address show'); run('ip link'); run('ip n'); run('ip r');
    const cmds = rt.events().filter((e) => e.t === 'command_run').map((e) => (e as { command: string }).command);
    expect(cmds).toEqual(['ip route', 'ip addr', 'ip addr', 'ip link', 'ip neigh', 'ip route']);
  });
  it('ip route in a pipeline still emits the event', () => {
    const { rt, run } = sess();
    expect(run('ip route | cat').stdout).toContain('10.0.1.0/24');
    expect(rt.events().some((e) => e.t === 'command_run' && e.command === 'ip route')).toBe(true);
  });
  it('ip route add changes the packet engine result, and del reverts it', () => {
    const { rt, run } = sess();
    expect(run('ping -c 1 10.0.2.20').exitCode).toBe(2);
    run('ip route add default via 10.0.1.1');
    expect(run('ping -c 1 10.0.2.20').exitCode).toBe(0);
    run('ip route del default');
    expect(run('ping -c 1 10.0.2.20').exitCode).toBe(2);
    expect(rt.snapshot().nodes['ws1']!.routes).toEqual([]);
  });
  it('ping emits packet events', () => {
    const { rt, run } = sess();
    run('ip route add default via 10.0.1.1'); run('ping -c 1 10.0.2.20');
    const kinds = new Set(rt.events().filter((e) => e.t === 'packet_hop').map((e) => (e as { kind: string }).kind));
    expect(kinds.has('icmp')).toBe(true);
    expect(kinds.has('arp')).toBe(true);
  });
  it('ip link set down then up changes link state and emits state_changed', () => {
    const { rt, run } = sess();
    run('ip link set eth0 down');
    expect(rt.snapshot().nodes['ws1']!.interfaces[0]!.admin).toBe('down');
    expect(rt.events().some((e) => e.t === 'state_changed')).toBe(true);
    run('ip link set eth0 up');
    expect(rt.snapshot().nodes['ws1']!.interfaces[0]!.admin).toBe('up');
  });
  it('unsupported subcommands and options name the option', () => {
    const { run } = sess();
    expect(run('ip xfrm state').stderr).toBe("nullroute: ip: option 'xfrm' is not simulated (see /help/supported)\n");
    expect(run('ip addr add 1.2.3.4/24 dev eth0').stderr).toContain("option 'add'");
    expect(run('ip -6 route').stderr).toContain("option '-6'");
    expect(run('ip link set eth0 mtu 1400').stderr).toContain("option 'mtu'");
    expect(run('ip route show table 5').stderr).toContain("option 'table'");
  });
  it('ping to a bare name is not resolved', () => {
    expect(sess().run('ping -c 1 example.test').stderr).toBe('ping: example.test: Name or service not known\n');
  });
});
