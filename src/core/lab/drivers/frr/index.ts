// FRR driver stub (T50). T51a to T51c replace it with the modes, keyword tree, and commands.
import type { DriverContext, DriverSession, PlatformDriver } from '../driver.ts';

function open(ctx: DriverContext): DriverSession {
  const host = () => ctx.net().nodes[ctx.nodeId]!.hostname;
  return {
    platform: 'frr',
    prompt: () => `${host()}# `,
    exec(line) {
      const cmd = line.trim();
      if (cmd === '') return { stdout: '', stderr: '', exitCode: 0 };
      if (cmd === 'exit') return { stdout: '', stderr: '', exitCode: 0, canonical: 'exit', exit: true };
      return { stdout: '', stderr: `nullroute: vtysh: command '${cmd}' is not simulated (see /help/supported)\n`, exitCode: 1 };
    },
  };
}

export const frrDriver: PlatformDriver = { platform: 'frr', open };
