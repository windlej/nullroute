import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { LabSchema } from '../../src/core/schema/index.ts';
import { tokenize } from '../../src/core/lab/shell/tokenize.ts';
import { parseLine } from '../../src/core/lab/shell/parse.ts';
import { createLabRuntime } from '../../src/core/lab/runtime.ts';
import { TIER1 } from '../../src/core/lab/drivers/linux/help.ts';
import { notSimulated } from '../../src/core/lab/drivers/linux/not-simulated.ts';

const dead = LabSchema.parse(parseYaml(fs.readFileSync(path.resolve(import.meta.dirname, '../../fixtures/labs/dead-air.yaml'), 'utf8')));
function session(node = 'ws1') {
  const rt = createLabRuntime();
  rt.load(dead);
  const s = rt.openSession(node);
  return { rt, s, run: (line: string) => rt.exec(s, line) };
}

describe('tokenizer (LAB-02)', () => {
  it('splits words and operators', () => {
    expect(tokenize('echo hi | cat > out')).toEqual([
      { type: 'word', value: 'echo' }, { type: 'word', value: 'hi' }, { type: 'op', value: '|' },
      { type: 'word', value: 'cat' }, { type: 'op', value: '>' }, { type: 'word', value: 'out' },
    ]);
  });
  it('handles quotes and >>', () => {
    expect(tokenize(`echo "a  b" 'c|d' >> f`)).toEqual([
      { type: 'word', value: 'echo' }, { type: 'word', value: 'a  b' }, { type: 'word', value: 'c|d' },
      { type: 'op', value: '>>' }, { type: 'word', value: 'f' },
    ]);
  });
  it('an unterminated quote is an error', () => {
    expect(() => tokenize('echo "oops')).toThrow(/unexpected EOF/);
  });
});

describe('parser (LAB-02)', () => {
  it('returns the expected tree for a line with a pipe and a redirect', () => {
    expect(parseLine('ip route | cat > /tmp/out')).toEqual({
      type: 'pipeline',
      commands: [
        { argv: ['ip', 'route'], redirects: [] },
        { argv: ['cat'], redirects: [{ op: '>', target: '/tmp/out' }] },
      ],
    });
  });
  it('parses an empty line as an empty pipeline', () => {
    expect(parseLine('   ')).toEqual({ type: 'pipeline', commands: [] });
  });
  it('rejects a pipe with nothing after it', () => {
    expect(() => parseLine('echo hi |')).toThrow(/syntax error/);
  });
  it('rejects a redirect with no target', () => {
    expect(() => parseLine('echo hi >')).toThrow(/syntax error/);
  });
});

describe('shell execution (LAB-02)', () => {
  it('echo x > /etc/resolv.conf then cat prints x', () => {
    const { run } = session();
    expect(run('echo x > /etc/resolv.conf').exitCode).toBe(0);
    expect(run('cat /etc/resolv.conf')).toMatchObject({ stdout: 'x\n', exitCode: 0 });
  });
  it('>> appends and > truncates', () => {
    const { run } = session();
    run('echo a > /tmp/f');
    run('echo b >> /tmp/f');
    expect(run('cat /tmp/f').stdout).toBe('a\nb\n');
    run('echo c > /tmp/f');
    expect(run('cat /tmp/f').stdout).toBe('c\n');
  });
  it('a pipe feeds stdout to the next command', () => {
    expect(session().run('echo hello | cat').stdout).toBe('hello\n');
  });
  it('cat on a missing file reports it and fails', () => {
    const r = session().run('cat /nope');
    expect(r.stderr).toBe('cat: /nope: No such file or directory\n');
    expect(r.exitCode).toBe(1);
  });
  it('files are per node and reset with the lab', () => {
    const { rt, s, run } = session();
    run('echo x > /tmp/f');
    const gw = rt.openSession('gw');
    expect(rt.exec(gw, 'cat /tmp/f').exitCode).toBe(1);
    rt.reset();
    expect(rt.exec(s, 'cat /tmp/f').exitCode).toBe(1);
  });
  it('virtual files reflect node state', () => {
    expect(session('gw').run('cat /etc/hostname').stdout).toBe('gw1\n');
    expect(session('gw').run('cat /proc/sys/net/ipv4/ip_forward').stdout).toBe('1\n');
    expect(session('ws1').run('cat /proc/sys/net/ipv4/ip_forward').stdout).toBe('0\n');
  });
  it('pwd, ls, hostname, and clear', () => {
    const { run } = session();
    expect(run('pwd').stdout).toBe('/root\n');
    expect(run('ls /etc').stdout).toContain('hostname');
    expect(run('hostname').stdout).toBe('ws1\n');
    expect(run('clear').exitCode).toBe(0);
  });
  it('a syntax error prints a bash style line', () => {
    const r = session().run('echo hi |');
    expect(r.exitCode).toBe(2);
    expect(r.stderr).toMatch(/syntax error/);
  });
});

describe('not-simulated line (LAB-02)', () => {
  it('an unlisted command prints the not-simulated line naming it', () => {
    const r = session().run('nmap 10.0.0.1');
    expect(r.stderr).toBe('nullroute: nmap: command is not simulated (see /help/supported)\n');
    expect(r.stdout).toBe('');
    expect(r.exitCode).toBe(127);
    expect(notSimulated('nmap')).toBe('nullroute: nmap: command is not simulated (see /help/supported)');
  });
  it('an unsupported option names the option', () => {
    expect(notSimulated('ip', "option 'xfrm'")).toBe("nullroute: ip: option 'xfrm' is not simulated (see /help/supported)");
  });
  it('does not emit a command_run event for an unlisted command', () => {
    expect(session().run('nmap x').events).toEqual([]);
  });
});

describe('help (LAB-02)', () => {
  it('lists every Linux tier 1 command', () => {
    const out = session().run('help').stdout;
    for (const c of ['ip addr', 'ip link', 'ip route', 'ip neigh', 'ping -c N', 'hostname', 'echo', 'cat', 'ls', 'pwd', 'clear', 'help', 'vtysh']) {
      expect(out, c).toContain(c);
    }
    expect(TIER1.map((t) => t.usage)).toEqual(['ip addr', 'ip link', 'ip route', 'ip neigh', 'ping -c N', 'hostname', 'echo', 'cat', 'ls', 'pwd', 'clear', 'help', 'vtysh']);
  });
});
