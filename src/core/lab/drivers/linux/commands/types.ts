import type { DriverContext, DriverSession } from '../../driver.ts';
import type { NodeState } from '../../../model.ts';

export interface Out { stdout: string; stderr: string; exitCode: number }
export interface CmdCtx { node: NodeState; stdin: string | null; ctx: DriverContext }
export type CmdResult = Out & { handoff?: DriverSession; canonical?: string };
export type Handler = (args: string[], c: CmdCtx) => CmdResult;

export const ok = (stdout = ''): Out => ({ stdout, stderr: '', exitCode: 0 });
export const fail = (stderr: string, exitCode = 1): Out => ({ stdout: '', stderr, exitCode });
