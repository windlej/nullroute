// Objective evaluator: state predicates, runtime events, and answer keys. Never typed text (LAB-03).
import type { Lab } from '../schema/index.ts';
import type { NetworkState } from './model.ts';
import { sendPing, type SimEvent } from './sim/engine.ts';
import type { ObjectiveResult } from './runtime.ts';

export interface GradeInput {
  def: Lab;
  net: NetworkState;
  events: SimEvent[];
  /** objective id to the chosen 0-based choice */
  answers: Record<string, number>;
}

/** Runs the packet engine on a copy, so grading never changes state or emits events. */
export function reachable(net: NetworkState, from: string, to: string): boolean {
  return sendPing(structuredClone(net), from, to).ok;
}

export function evaluateObjectives(i: GradeInput): ObjectiveResult[] {
  return i.def.objectives.map((o): ObjectiveResult => {
    if (o.kind === 'state') {
      const r = o.assert.reachable;
      return { id: o.id, kind: 'state', met: reachable(i.net, r.from, r.to) };
    }
    if (o.kind === 'observation') {
      const a = o.assert;
      const met = i.events.some((e) => e.t === 'command_run' && e.node === a.node && e.driver === a.platform && e.command === a.command);
      return { id: o.id, kind: 'observation', met };
    }
    const q = o.from_fault ? i.def.fault_pool.find((f) => f.id === i.net.activeFaults[0])?.question : o.question;
    const chosen = i.answers[o.id];
    return { id: o.id, kind: 'question', met: q !== undefined && chosen !== undefined && chosen === q.answer };
  });
}
