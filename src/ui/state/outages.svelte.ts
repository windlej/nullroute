// Active outages for the views. Computes raise and clear transitions and writes them (MAP-04a).
import type { NullRouteDb } from '../../data/db.ts';
import { outagesRepo } from '../../data/repositories/outages.ts';
import { updateOutages, rankOutages, type OutageInputs, type ActiveOutage } from '../../core/scoring/outages.ts';
import { blastRadius } from '../../core/scoring/outages.ts';

export interface OutageRow { key: string; kind: 'link' | 'node'; target: string; blastRadius: number; raisedAt: number }

export const outages = $state<{ active: OutageRow[] }>({ active: [] });

/** Reconciles stored outages with freshly computed health, stores the transitions, and refreshes the list. */
export async function syncOutages(db: NullRouteDb, inputs: OutageInputs, now = Date.now()): Promise<void> {
  const repo = outagesRepo(db);
  const stored = await repo.active();
  const active: ActiveOutage[] = stored.map((o) => ({ key: `${o.kind}:${o.target}`, kind: o.kind, target: o.target }));
  await repo.apply(updateOutages(inputs, active), now);
  const rows = (await repo.active()).map((o): OutageRow => ({
    key: `${o.kind}:${o.target}`, kind: o.kind, target: o.target, raisedAt: o.raisedAt,
    blastRadius: blastRadius({ kind: o.kind, target: o.target }, inputs.deps),
  }));
  outages.active = rankOutages(rows);
}
