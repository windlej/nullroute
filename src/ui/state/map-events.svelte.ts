// One bus for map events (MAP-09a to MAP-09d, MAP-13, A11Y-05). A stored review, a completed lab run, and a stored
// teach-back each emit an event carrying the map as it was before the write. The event plays on the Grid or the
// Review queue: packets to dependents, then the state changes and outage clears it caused.
import { stateTransitions, outageTransitions, type StateTransition } from '../../core/scoring/transitions.ts';
import { map, loadMap, type MapRow } from './map.svelte.ts';
import { outages, takeIncidentClears, type OutageRow } from './outages.svelte.ts';
import { propagate } from './propagation.svelte.ts';
import { durationParts } from '../../core/scoring/transitions.ts';
import { preferences } from './preferences.svelte.ts';
import { strings } from '../strings.ts';

const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);

/** `2 d 4 h`, `1 h 30 min`, or `12 min`: the two largest units that apply (MAP-13b). */
export function durationText(ms: number): string {
  const { d, h, min } = durationParts(ms);
  const u = strings.events;
  if (d > 0) return `${d} ${text(u.d)} ${h} ${text(u.h)}`;
  if (h > 0) return `${h} ${text(u.h)} ${min} ${text(u.min)}`;
  return `${min} ${text(u.min)}`;
}

const titleOf = (id: string) => map.rows.find((r) => r.id === id)?.title ?? id;
const targetText = (t: string) => t.split('>').map(titleOf).join(' > ');
const signed = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}`;

/** One sentence of facts for the live region (A11Y-05): `Link A > B cleared after 2 d 4 h`. */
export function logText(e: LogEntry): string {
  const u = strings.events;
  switch (e.kind) {
    case 'state': return `${titleOf(e.target)} ${text(strings.health[e.from])} > ${text(strings.health[e.to])}, ${text(u.mastery)} ${signed(e.dM)}`;
    case 'raise': return `${text(e.outage === 'link' ? strings.outages.kindLink : strings.outages.kindNode)} ${targetText(e.target)} ${text(u.raised)}`;
    case 'clear': return `${text(e.outage === 'link' ? strings.outages.kindLink : strings.outages.kindNode)} ${targetText(e.target)} ${text(u.clearedAfter)} ${durationText(e.openMs)}`;
    case 'incident': return `${text(strings.outages.incident)} ${titleOf(e.target)}, ${e.count} ${text(u.outages)}, ${text(u.clearedAfter)} ${durationText(e.openMs)}`;
  }
}

/** Local wall-clock time as HH:MM, read without a mutable Date. */
export function clockText(at: number): string {
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }).format(at);
}

/** A ticker cell (STY-06a): time, kind, target, and new state, values only. */
export function tickerText(e: LogEntry): string {
  const hhmm = clockText(e.at);
  const u = strings.events;
  switch (e.kind) {
    case 'state': return `${hhmm} ${text(u.state)} ${titleOf(e.target)} ${text(strings.health[e.to]).toUpperCase()}`;
    case 'raise': return `${hhmm} ${text(e.outage === 'link' ? u.link : u.node)} ${targetText(e.target)} ${text(u.raisedShort)}`;
    case 'clear': return `${hhmm} ${text(e.outage === 'link' ? u.link : u.node)} ${targetText(e.target)} ${text(u.cleared)}`;
    case 'incident': return `${hhmm} ${text(u.incident)} ${titleOf(e.target)} ${text(u.cleared)}`;
  }
}

/** `Aging > Healthy +0.14` (MAP-13a). */
export function stampText(t: StateTransition): string {
  return `${text(strings.health[t.from])} > ${text(strings.health[t.to])} ${t.dM >= 0 ? '+' : ''}${t.dM.toFixed(2)}`;
}

export type MapEventKind = 'review' | 'lab' | 'teachback';

interface Pending { kind: MapEventKind; concepts: string[]; rows: MapRow[]; outages: OutageRow[] }

/** One line of the event log (STY-06a, A11Y-05). `target` is a concept ID or a `from>to` link. */
export type LogEntry =
  | { kind: 'state'; at: number; target: string; from: StateTransition['from']; to: StateTransition['to']; dM: number }
  | { kind: 'raise'; at: number; target: string; outage: 'link' | 'node' }
  | { kind: 'clear'; at: number; target: string; outage: 'link' | 'node'; openMs: number }
  | { kind: 'incident'; at: number; target: string; count: number; openMs: number };

export const LOG_SIZE = 5;

export const mapEvents = $state({
  /** Events waiting for the Grid or the Review queue (MAP-09d). */
  pending: 0,
  /** Concept ID to the state change shown as a stamp (MAP-13a). */
  stamps: {} as Record<string, StateTransition>,
  /** Outages cleared by the last event, shown as CLEARED stickers (MAP-13b). */
  cleared: [] as { key: string; kind: 'link' | 'node'; target: string; openMs: number }[],
  /** The latest entries, newest first (STY-06a). */
  log: [] as LogEntry[],
  /** Entries from the last event, announced in the live region (A11Y-05). */
  latest: [] as LogEntry[],
  /** Increments when an event finishes playing. */
  played: 0,
});

const queue: Pending[] = [];

/** Records an event. Call it after the write is stored and before the map reloads. */
export function emitMapEvent(kind: MapEventKind, concepts: string[]): void {
  queue.push({ kind, concepts, rows: $state.snapshot(map.rows) as MapRow[], outages: $state.snapshot(outages.active) as OutageRow[] });
  mapEvents.pending = queue.length;
}

/** Stamps and stickers stay until the next event or until the user leaves the view (MAP-13a, MAP-13b). */
export function clearMarks(): void {
  if (Object.keys(mapEvents.stamps).length) mapEvents.stamps = {};
  if (mapEvents.cleared.length) mapEvents.cleared = [];
}

/** Appends log entries; the incident clear event (MAP-04g) also comes through here. */
export function pushLog(entries: LogEntry[]): void {
  if (entries.length === 0) return;
  mapEvents.latest = entries;
  mapEvents.log = [...[...entries].reverse(), ...mapEvents.log].slice(0, LOG_SIZE);
}

let playing: Promise<void> | null = null;

/** Plays every queued event as one: packets from the union of their concepts, held from the oldest map state. */
export function playMapEvents(now: () => number = Date.now): Promise<void> {
  if (playing || queue.length === 0) return playing ?? Promise.resolve();
  playing = (async () => {
    const batch = queue.splice(0);
    mapEvents.pending = 0;
    clearMarks();
    const first = batch[0]!;
    const concepts = batch.flatMap((b) => b.concepts).filter((c, i, all) => all.indexOf(c) === i);
    await propagate(concepts, first.rows, () => loadMap());
    const at = now();
    const states = stateTransitions(first.rows, map.rows);
    const ot = outageTransitions(first.outages, outages.active, at);
    mapEvents.stamps = Object.fromEntries(states.map((s) => [s.id, s]));
    mapEvents.cleared = ot.cleared;
    pushLog([
      ...states.map((s): LogEntry => ({ kind: 'state', at, target: s.id, from: s.from, to: s.to, dM: s.dM })),
      ...ot.raised.map((o): LogEntry => ({ kind: 'raise', at, target: o.target, outage: o.kind })),
      ...ot.cleared.map((o): LogEntry => ({ kind: 'clear', at, target: o.target, outage: o.kind, openMs: o.openMs })),
      ...takeIncidentClears().map((c): LogEntry => ({ kind: 'incident', at, target: c.root, count: c.count, openMs: c.openMs })),
    ]);
    mapEvents.played += 1;
  })().finally(() => {
    playing = null;
    // Events stored while this one played go next.
    if (queue.length) void playMapEvents(now);
  });
  return playing;
}
