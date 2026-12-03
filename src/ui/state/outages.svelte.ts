// Active outages for the views. Computes raise and clear transitions and writes them (MAP-04a).
import type { NullRouteDb } from '../../data/db.ts';
import { outagesRepo } from '../../data/repositories/outages.ts';
import { updateOutages, rankOutages, type OutageInputs, type ActiveOutage } from '../../core/scoring/outages.ts';
import { blastRadius, type LatestReview } from '../../core/scoring/outages.ts';
import { loadBundle } from '../../content/loader.ts';
import { incidents as groupIncidents, type Incident } from '../../core/scoring/incidents.ts';
import { fixEstimate, type EstimateInputs } from '../../core/scoring/fix-estimate.ts';

export interface OutageRow { key: string; kind: 'link' | 'node'; target: string; blastRadius: number; raisedAt: number }

/** An incident with its derived state and a fix estimate per root (MAP-04d, MAP-04f). */
export interface IncidentRow extends Incident { state: 'open' | 'working'; estimates: { root: string; clears: number; of: number }[] }
/** What the map passes for incidents: per-concept R_seen and stage, and the inputs for the fix estimate. */
export interface IncidentExtra { stage: Record<string, number>; Rseen: Record<string, number | null>; estimate: EstimateInputs }
export interface IncidentClear { root: string; count: number; openMs: number }

export interface LogRow { id: number; kind: 'link' | 'node'; target: string; raisedAt: number; clearedAt: number }

export const outages = $state<{ active: OutageRow[]; incidents: IncidentRow[]; incidentClears: IncidentClear[]; log: LogRow[] }>({
  active: [], incidents: [], log: [],
  /** Incidents whose last outage cleared, waiting for the map event that announces them (MAP-04g). */
  incidentClears: [],
});

/** The latest review of each card, grouped by concept, for the passing-review rule (CL-084). */
async function latestReviews(db: NullRouteDb): Promise<Record<string, LatestReview[]>> {
  const conceptOf = Object.fromEntries((await loadBundle()).cards.map((c) => [c.id, c.concept]));
  const last: Record<string, LatestReview> = {};
  for (const r of await db.reviews.toArray()) {
    const prev = last[r.cardId];
    if (!prev || r.timestamp >= prev.at) last[r.cardId] = { cardId: r.cardId, at: r.timestamp, rating: r.rating };
  }
  const out: Record<string, LatestReview[]> = {};
  for (const r of Object.values(last)) {
    const c = conceptOf[r.cardId];
    if (c) (out[c] ??= []).push(r);
  }
  return out;
}

/** Reconciles stored outages with freshly computed health, stores the transitions, and refreshes the list. */
export async function syncOutages(db: NullRouteDb, inputs: OutageInputs, now = Date.now(), extra?: IncidentExtra): Promise<void> {
  const repo = outagesRepo(db);
  const stored = await repo.active();
  const active: ActiveOutage[] = stored.map((o) => ({ key: `${o.kind}:${o.target}`, kind: o.kind, target: o.target, raisedAt: o.raisedAt }));
  await repo.apply(updateOutages({ ...inputs, latest: inputs.latest ?? await latestReviews(db) }, active), now);
  const rows = (await repo.active()).map((o): OutageRow => ({
    key: `${o.kind}:${o.target}`, kind: o.kind, target: o.target, raisedAt: o.raisedAt,
    blastRadius: blastRadius({ kind: o.kind, target: o.target }, inputs.deps),
  }));
  outages.active = rankOutages(rows);
  if (!extra) return;

  // Incidents (MAP-04b to MAP-04d): Working once any review, lab run, or teach-back on a member concept is stored
  // after the incident opened.
  const bundle = await loadBundle();
  const conceptOf = Object.fromEntries(bundle.cards.map((c) => [c.id, c.concept]));
  const labConcepts = Object.fromEntries(bundle.labs.map((l) => [l.id, l.concepts]));
  const lastActivity: Record<string, number> = {};
  const touch = (c: string | undefined, t: number) => { if (c && t > (lastActivity[c] ?? -Infinity)) lastActivity[c] = t; };
  for (const r of await db.reviews.toArray()) touch(conceptOf[r.cardId], r.timestamp);
  for (const r of await db.labRuns.toArray()) for (const c of labConcepts[r.labId] ?? []) touch(c, r.startedAt);
  for (const t of await db.teachbacks.toArray()) touch(t.conceptId, t.timestamp);
  const byKey = Object.fromEntries(rows.map((r) => [r.key, r]));
  const concepts = (key: string) => { const o = byKey[key]!; return o.kind === 'link' ? o.target.split('>') : [o.target]; };

  const next = groupIncidents(rows, { deps: inputs.deps, stage: extra.stage, Rseen: extra.Rseen }).map((i): IncidentRow => ({
    ...i,
    state: i.members.flatMap(concepts).some((c) => (lastActivity[c] ?? -Infinity) >= i.openedAt) ? 'working' : 'open',
    estimates: i.roots.map((root) => ({ root, ...fixEstimate(root, i.members.map((k) => byKey[k]!), extra.estimate) })),
  }));
  // MAP-04g: an incident clears when none of its outages is active any more.
  const clears = outages.incidents
    .filter((i) => !i.members.some((k) => k in byKey))
    .map((i): IncidentClear => ({ root: i.roots[0]!, count: i.members.length, openMs: now - i.openedAt }));
  if (clears.length) outages.incidentClears = [...outages.incidentClears, ...clears];
  outages.incidents = next;
}

/** Cleared outages, newest first (MAP-04e), read from the `outages` table. */
export async function loadOutageLog(db: NullRouteDb): Promise<void> {
  outages.log = (await outagesRepo(db).all())
    .filter((o): o is typeof o & { clearedAt: number } => o.clearedAt !== null)
    .map((o): LogRow => ({ id: o.id!, kind: o.kind, target: o.target, raisedAt: o.raisedAt, clearedAt: o.clearedAt }))
    .sort((a, b) => b.clearedAt - a.clearedAt || b.id - a.id);
}

/** Takes the incident clears waiting to be announced (MAP-04g). */
export function takeIncidentClears(): IncidentClear[] {
  const out = outages.incidentClears;
  if (out.length) outages.incidentClears = [];
  return out;
}
