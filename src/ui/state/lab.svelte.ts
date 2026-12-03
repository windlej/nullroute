// Lab page state (LAB-04, LAB-05). The simulator is reached only through LabRuntime (LAB-07).
import { loadBundle } from '../../content/loader.ts';
import { createLabRuntime, type LabDefinition, type LabRuntime, type ObjectiveResult, type SessionId, type SimEvent } from '../../core/lab/runtime.ts';
import { hopsOf, layoutLab, playHops, traceRows, type Hop, type LabLayout, type TraceRow } from '../../scene/packets.ts';
import { recordLabRun } from './mastery.svelte.ts';
import { reducedMotion } from './motion.svelte.ts';
import { emitMapEvent } from './map-events.svelte.ts';

export interface TermLine { kind: 'in' | 'out' | 'err'; text: string }
export interface Terminal { nodeId: string; hostname: string; session: SessionId; prompt: string; lines: TermLine[] }

export interface TraceGroup { command: string; node: string; rows: TraceRow[] }

export const lab = $state({
  status: 'loading' as 'loading' | 'ready' | 'missing' | 'error',
  def: null as LabDefinition | null,
  terminals: [] as Terminal[],
  active: '',
  objectives: [] as ObjectiveResult[],
  answers: {} as Record<string, number>,
  hintsRevealed: 0,
  resets: 0,
  complete: false,
  /** Packet events per command, for the trace list (LAB-07, LAB-08). */
  trace: [] as TraceGroup[],
  layout: { nodes: [], links: [] } as LabLayout,
  /** The hop being shown, or null. Set only when motion is allowed. */
  hop: null as Hop | null,
  playing: false,
  dropAt: null as string | null,
});

let rt: LabRuntime | null = null;
let unsubscribe: (() => void) | null = null;
let cancelPlayback: (() => void) | null = null;
let batch: SimEvent[] = [];
let startedAt = 0;
let recorded = false;
const CLEAR = '\u001b[H\u001b[2J';

function openTerminals(): void {
  lab.terminals = rt!.nodes().filter((n) => n.shell).map((n) => {
    const session = rt!.openSession(n.id);
    return { nodeId: n.id, hostname: n.hostname, session, prompt: rt!.prompt(session), lines: [] };
  });
  if (!lab.terminals.some((t) => t.nodeId === lab.active)) lab.active = lab.terminals[0]?.nodeId ?? '';
}

async function refresh(): Promise<void> {
  if (!rt || !lab.def) return;
  lab.objectives = rt.evaluate();
  const allMet = lab.objectives.every((o) => o.met);
  if (allMet && !recorded) {
    recorded = true;
    lab.complete = true;
    await recordLabRun({
      labId: lab.def.id, seed: 0, startedAt, hintsUsed: lab.hintsRevealed, resets: lab.resets,
      objectiveResults: Object.fromEntries(lab.objectives.map((o) => [o.id, o.met])),
    });
    emitMapEvent('lab', [...lab.def.concepts]);
  }
}

export async function openLab(id: string): Promise<void> {
  lab.status = 'loading';
  try {
    const bundle = await loadBundle();
    const def = bundle.labs.find((l) => l.id === id) ?? null;
    if (!def) { lab.def = null; lab.status = 'missing'; return; }
    stopPlayback();
    unsubscribe?.();
    rt = createLabRuntime();
    unsubscribe = rt.subscribe((e) => { if (e.t === 'packet_hop' || e.t === 'packet_drop') batch.push(e); });
    rt.load(def);
    lab.trace = [];
    lab.layout = layoutLab(rt.snapshot());
    lab.def = def;
    lab.answers = {};
    lab.hintsRevealed = 0;
    lab.resets = 0;
    lab.complete = false;
    recorded = false;
    startedAt = Date.now();
    lab.active = '';
    openTerminals();
    lab.objectives = rt.evaluate();
    lab.status = 'ready';
  } catch {
    lab.status = 'error';
  }
}

function stopPlayback(): void {
  cancelPlayback?.();
  cancelPlayback = null;
  lab.hop = null;
  lab.playing = false;
  lab.dropAt = null;
}

/** Shows the hops of one command, one per step, unless motion is reduced. The trace list always has them. */
function showPackets(events: SimEvent[], command: string, node: string): void {
  stopPlayback();
  const rows = traceRows(events);
  if (rows.length === 0) return;
  lab.trace.push({ command, node, rows });
  const drop = rows.find((r) => r.kind === 'drop');
  const hops = hopsOf(events);
  if (reducedMotion()) { lab.dropAt = drop?.kind === 'drop' ? drop.at : null; return; }
  lab.playing = true;
  cancelPlayback = playHops(hops, (h) => { lab.hop = h; }, () => {
    lab.hop = null;
    lab.playing = false;
    lab.dropAt = drop?.kind === 'drop' ? drop.at : null;
    cancelPlayback = null;
  });
}

export async function runLine(nodeId: string, line: string): Promise<void> {
  const t = lab.terminals.find((x) => x.nodeId === nodeId);
  if (!rt || !t || line.trim() === '') return;
  batch = [];
  const r = rt.exec(t.session, line);
  showPackets(batch, line, nodeId);
  t.lines.push({ kind: 'in', text: `${t.prompt}${line}` });
  if (r.stdout.includes(CLEAR)) t.lines = [];
  const out = r.stdout.replace(CLEAR, '');
  if (out) t.lines.push({ kind: 'out', text: out });
  if (r.stderr) t.lines.push({ kind: 'err', text: r.stderr });
  t.prompt = rt.prompt(t.session);
  await refresh();
}

export async function answer(objectiveId: string, choice: number): Promise<void> {
  if (!rt) return;
  rt.answer(objectiveId, choice);
  lab.answers[objectiveId] = choice;
  await refresh();
}

export function revealHint(): void {
  if (lab.def && lab.hintsRevealed < lab.def.hints.length) lab.hintsRevealed += 1;
}

export async function resetLab(): Promise<void> {
  if (!rt) return;
  rt.reset();
  stopPlayback();
  lab.trace = [];
  lab.layout = layoutLab(rt.snapshot());
  lab.resets += 1;
  lab.answers = {};
  lab.complete = false;
  recorded = false;
  openTerminals();
  await refresh();
}

/** The question for a question objective: its own, or the active fault's. */
export function questionFor(objectiveId: string): { prompt: string; choices: string[] } | null {
  if (!rt || !lab.def) return null;
  const o = lab.def.objectives.find((x) => x.id === objectiveId);
  if (!o || o.kind !== 'question') return null;
  if (!o.from_fault) return o.question ?? null;
  const fid = rt.snapshot().activeFaults[0];
  return lab.def.fault_pool.find((f) => f.id === fid)?.question ?? null;
}

export function objectiveText(objectiveId: string): string {
  const o = lab.def?.objectives.find((x) => x.id === objectiveId);
  if (!o) return objectiveId;
  return o.kind === 'question' ? (questionFor(objectiveId)?.prompt ?? objectiveId) : o.text;
}
