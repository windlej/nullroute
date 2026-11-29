// Linux driver: shell, virtual filesystem, and tier 1 commands (T25a, T25b adds `ip` and `ping`).
import type { DriverContext, DriverExec, DriverSession, PlatformDriver } from '../driver.ts';
import { frrDriver } from '../frr/index.ts';
import { parseLine } from '../../shell/parse.ts';
import { vfsFor } from '../../shell/vfs.ts';
import { helpText } from './help.ts';
import { notSimulated } from './not-simulated.ts';
import type { NodeState } from '../../model.ts';

interface Out { stdout: string; stderr: string; exitCode: number }
interface CmdCtx { node: NodeState; stdin: string | null; ctx: DriverContext }
type Handler = (args: string[], c: CmdCtx) => Out & { handoff?: DriverSession };

const ok = (stdout = ''): Out => ({ stdout, stderr: '', exitCode: 0 });
const fail = (stderr: string, exitCode = 1): Out => ({ stdout: '', stderr, exitCode });

const handlers: Record<string, Handler> = {
  hostname: (_a, c) => ok(`${c.node.hostname}\n`),
  echo: (a) => {
    const n = a[0] === '-n';
    return ok(`${(n ? a.slice(1) : a).join(' ')}${n ? '' : '\n'}`);
  },
  pwd: () => ok('/root\n'),
  clear: () => ok('\u001b[H\u001b[2J'),
  help: () => ok(helpText()),
  cat: (a, c) => {
    if (a.length === 0) return ok(c.stdin ?? '');
    const vfs = vfsFor(c.node);
    let out = '';
    let err = '';
    for (const f of a) {
      if (vfs.isDir(f)) { err += `cat: ${f}: Is a directory\n`; continue; }
      const text = vfs.read(f);
      if (text === undefined) err += `cat: ${f}: No such file or directory\n`;
      else out += text;
    }
    return { stdout: out, stderr: err, exitCode: err ? 1 : 0 };
  },
  ls: (a, c) => {
    const vfs = vfsFor(c.node);
    const path = a.find((x) => !x.startsWith('-')) ?? '/root';
    const names = vfs.list(path);
    if (names) return ok(names.length ? `${names.join('\n')}\n` : '');
    if (vfs.read(path) !== undefined) return ok(`${path}\n`);
    return fail(`ls: cannot access '${path}': No such file or directory\n`, 2);
  },
  vtysh: (_a, c) => {
    if (c.node.routing !== 'frr') return fail('bash: vtysh: command not found\n', 127);
    return { ...ok(), handoff: frrDriver.open(c.ctx) };
  },
  exit: () => ok(),
};

/* `ip` and `ping` are on the tier 1 list but their handlers arrive in T25b; until then they print the not-simulated line. */

function open(ctx: DriverContext): DriverSession {
  const node = () => ctx.net().nodes[ctx.nodeId]!;
  return {
    platform: 'linux',
    prompt: () => `root@${node().hostname}:~# `,
    exec(line): DriverExec {
      let tree;
      try { tree = parseLine(line); } catch (e) { return { ...fail(`bash: ${(e as Error).message}\n`, 2) }; }
      const vfs = vfsFor(node());
      let stdin: string | null = null;
      let last: Out = ok();
      let canonical: string | undefined;
      let handoff: DriverSession | undefined;
      let stderr = '';
      for (const [i, cmd] of tree.commands.entries()) {
        const name = cmd.argv[0];
        let res: Out & { handoff?: DriverSession };
        if (name === undefined) res = ok();
        else if (handlers[name]) {
          res = handlers[name](cmd.argv.slice(1), { node: node(), stdin, ctx });
          if (i === 0) canonical = name;
        } else {
          res = { stdout: '', stderr: `${notSimulated(name)}\n`, exitCode: 127 };
        }
        if (res.handoff) handoff = res.handoff;
        stderr += res.stderr;
        let stdout = res.stdout;
        for (const r of cmd.redirects) {
          const e = vfs.write(r.target, stdout, r.op === '>>');
          if (e) stderr += `bash: ${r.target}: ${e}\n`;
          stdout = '';
        }
        stdin = stdout;
        last = { stdout, stderr: '', exitCode: res.exitCode };
      }
      return {
        stdout: last.stdout, stderr, exitCode: last.exitCode,
        ...(canonical ? { canonical } : {}),
        ...(handoff ? { handoff } : {}),
      };
    },
  };
}

export const linuxDriver: PlatformDriver = { platform: 'linux', open };
