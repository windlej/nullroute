// Platform driver interface (PLT-03c, LAB-07). One driver session per terminal and platform.
import type { NetworkState } from '../model.ts';
import type { SimEvent } from '../sim/engine.ts';

export interface DriverContext {
  /** The live network state. Read it through this getter; reset replaces the object. */
  net(): NetworkState;
  nodeId: string;
  emit(e: SimEvent): void;
}

export interface DriverExec {
  stdout: string;
  stderr: string;
  exitCode: number;
  /** The command after abbreviation expansion, set when the line was a recognized command. Drives command_run events. */
  canonical?: string;
  /** Start another driver session on top of this one (for example `vtysh`). */
  handoff?: DriverSession;
  /** Leave this driver session (for example `exit` in `vtysh`). */
  exit?: boolean;
}

export interface DriverSession {
  readonly platform: 'linux' | 'frr';
  prompt(): string;
  exec(line: string): DriverExec;
}

export interface PlatformDriver {
  readonly platform: 'linux' | 'frr';
  open(ctx: DriverContext): DriverSession;
}
