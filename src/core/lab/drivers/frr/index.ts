// FRR driver: vtysh modes, the keyword tree, and command dispatch (T51a, T51b). Tier 1 commands are in commands/ (T51c).
import type { DriverContext, DriverExec, DriverSession, PlatformDriver } from '../driver.ts';
import { messages } from './messages.ts';
import { parentMode, promptFor } from './modes.ts';
import { resolve, type Resolution } from './tree.ts';
import { trees } from './tree-data/index.ts';
import { handlers } from './commands/index.ts';
import type { FrrState } from './commands/types.ts';

const done = (r: Partial<DriverExec> = {}): DriverExec => ({ stdout: '', stderr: '', exitCode: 0, ...r });
type Ok = Extract<Resolution, { kind: 'ok' }>;

function open(ctx: DriverContext): DriverSession {
  const state: FrrState = { mode: 'exec', iface: null };
  const node = () => ctx.net().nodes[ctx.nodeId]!;

  /** Runs one resolved command. `treeMode` is the tree it came from, which keys its handler. */
  function run(res: Ok, treeMode: 'exec' | 'config' | 'config-if'): DriverExec {
    const key = res.canonical;
    // Mode commands change the session state, not the node.
    if (key === 'exit') {
      const up = parentMode(state.mode);
      if (up === null) return done({ canonical: 'exit', exit: true });
      state.mode = up;
      if (up === 'config') state.iface = null;
      return done({ canonical: 'exit' });
    }
    if (key === 'end') { state.mode = 'exec'; state.iface = null; return done({ canonical: 'end' }); }
    if (key === 'configure terminal') { state.mode = 'config'; return done({ canonical: key }); }
    if (key === 'interface') {
      const name = res.args[0]!;
      if (!node().interfaces.some((i) => i.name === name)) return done({ stderr: messages.noInterface(name), exitCode: 1 });
      state.mode = 'config-if';
      state.iface = name;
      return done({ canonical: key });
    }
    const handler = res.simulated ? handlers[`${treeMode}:${key}`] : undefined;
    if (!handler) return done({ stderr: messages.notSimulated(key), exitCode: 1 });
    const out = handler({ node: node(), net: ctx.net(), iface: state.iface, args: res.args, emit: ctx.emit });
    return done({ stdout: out.stdout ?? '', stderr: out.stderr ?? '', exitCode: out.exitCode ?? 0, canonical: key });
  }

  function fault(r: Exclude<Resolution, Ok>, line: string): DriverExec {
    const text = r.kind === 'unknown' ? messages.unknown(line) : r.kind === 'incomplete' ? messages.incomplete() : messages.ambiguous();
    return done({ stderr: text, exitCode: 1 });
  }

  return {
    platform: 'frr',
    prompt: () => promptFor(state.mode, node().frrHostname ?? node().hostname),
    exec(line): DriverExec {
      if (line.trim() === '') return done();
      let treeMode = state.mode;
      let res = resolve(trees[treeMode], line);
      // Interface mode falls back to global configuration commands, and the session moves up (vtysh behavior, unverified).
      if (res.kind === 'unknown' && state.mode === 'config-if') {
        const up = resolve(trees.config, line);
        if (up.kind === 'ok') { res = up; treeMode = 'config'; state.mode = 'config'; state.iface = null; }
      }
      if (res.kind !== 'ok') return fault(res, line);
      if (res.canonical === 'do') {
        const inner = resolve(trees.exec, res.args[0]!);
        if (inner.kind !== 'ok') return fault(inner, res.args[0]!);
        if (inner.canonical === 'exit' || inner.canonical === 'configure terminal') return done({ stderr: messages.unknown(res.args[0]!), exitCode: 1 });
        return run(inner, 'exec');
      }
      return run(res, treeMode);
    },
  };
}

export const frrDriver: PlatformDriver = { platform: 'frr', open };
