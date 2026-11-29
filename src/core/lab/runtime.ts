// LabRuntime: the only core/lab module that ui and scene may import (LAB-07).
import type { Lab, ShippedPlatform } from '../schema/index.ts';
import { buildNetwork } from './build.ts';
import type { NetworkState } from './model.ts';
import type { DropReason, SimEvent } from './sim/engine.ts';
import { TerminalSession } from './session.ts';
import { evaluateObjectives } from './grade.ts';
import { linuxDriver } from './drivers/linux/index.ts';

export type { Lab as LabDefinition, ShippedPlatform, NetworkState, SimEvent, DropReason };
export type SessionId = string;
export interface NodeInfo { id: string; hostname: string; shell: boolean; routing?: 'frr' }
export interface ExecResult { stdout: string; stderr: string; exitCode: number; events: SimEvent[] }
export interface ObjectiveResult { id: string; kind: 'state' | 'observation' | 'question'; met: boolean }

export interface LabRuntime {
  load(def: Lab, opts?: { seed?: number; faults?: string[] }): void;
  nodes(): NodeInfo[];
  openSession(nodeId: string): SessionId;
  prompt(session: SessionId): string;
  exec(session: SessionId, line: string): ExecResult;
  snapshot(): NetworkState;
  evaluate(): ObjectiveResult[];
  /** Records the chosen 0-based answer for a question objective. */
  answer(objectiveId: string, choice: number): void;
  /** Every event emitted since load or reset. */
  events(): SimEvent[];
  reset(): void;
  subscribe(fn: (e: SimEvent) => void): () => void;
}

export function createLabRuntime(): LabRuntime {
  let def: Lab | null = null;
  let faults: string[] | undefined;
  let net: NetworkState | null = null;
  let counter = 0;
  let log: SimEvent[] = [];
  let answers: Record<string, number> = {};
  const sessions = new Map<SessionId, TerminalSession>();
  const listeners = new Set<(e: SimEvent) => void>();
  const emit = (e: SimEvent) => { log.push(e); for (const fn of listeners) fn(e); };
  const need = () => { if (!net || !def) throw new Error('no lab loaded'); return { net, def }; };

  return {
    load(d, opts) {
      def = d;
      faults = opts?.faults;
      net = buildNetwork(d, { faults });
      sessions.clear();
      log = [];
      answers = {};
    },
    nodes() {
      return Object.values(need().net.nodes).map((n): NodeInfo => ({ id: n.id, hostname: n.hostname, shell: n.shell, ...(n.routing ? { routing: n.routing } : {}) }));
    },
    openSession(nodeId) {
      const { net: n } = need();
      const node = n.nodes[nodeId];
      if (!node) throw new Error(`unknown node "${nodeId}"`);
      if (!node.shell) throw new Error(`node "${nodeId}" has no shell`);
      const id = `s${++counter}`;
      sessions.set(id, new TerminalSession({ net: () => net!, nodeId, emit }, (ctx) => linuxDriver.open(ctx)));
      return id;
    },
    prompt(id) {
      const s = sessions.get(id);
      if (!s) throw new Error(`unknown session "${id}"`);
      return s.prompt();
    },
    exec(id, line) {
      const s = sessions.get(id);
      if (!s) throw new Error(`unknown session "${id}"`);
      const { net: n } = need();
      const events: SimEvent[] = [];
      const r = s.exec(line);
      n.tick += 1;
      if (r.canonical !== undefined) {
        events.push({ t: 'command_run', tick: n.tick, node: nodeOf(s), driver: r.driver, command: r.canonical });
      }
      for (const e of events) emit(e);
      return { stdout: r.stdout, stderr: r.stderr, exitCode: r.exitCode, events };
    },
    snapshot() {
      return structuredClone(need().net);
    },
    evaluate() {
      const { net: n, def: d } = need();
      return evaluateObjectives({ def: d, net: n, events: log, answers });
    },
    answer(id, choice) {
      answers[id] = choice;
    },
    events() {
      return [...log];
    },
    reset() {
      const { def: d } = need();
      net = buildNetwork(d, { faults });
      for (const s of sessions.values()) s.reset();
      log = [];
      answers = {};
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
  };

  function nodeOf(s: TerminalSession): string {
    return s.nodeId;
  }
}
