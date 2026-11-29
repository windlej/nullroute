import type { NetworkState, NodeState } from '../../../model.ts';
import type { SimEvent } from '../../../sim/engine.ts';
import type { Mode } from '../modes.ts';

export interface FrrState { mode: Mode; iface: string | null }

export interface FrrCtx {
  node: NodeState;
  net: NetworkState;
  /** The current iface (interface mode), read only. */
  iface: string | null;
  /** Argument tokens that were not keywords (addresses, names, text). */
  args: string[];
  emit(e: SimEvent): void;
}
export interface FrrOut { stdout?: string; stderr?: string; exitCode?: number }
export type FrrHandler = (c: FrrCtx) => FrrOut;
