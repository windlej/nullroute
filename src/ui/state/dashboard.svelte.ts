// Dashboard v0 values (SCR-04a to SCR-04c): mastery per domain, ten weakest concepts, streak.
import { loadMap, map } from './map.svelte.ts';
import { getDb, settings } from './settings.svelte.ts';
import { reviewsRepo } from '../../data/repositories/reviews.ts';
import { streak } from '../../core/scoring/streak.ts';

export interface DomainMastery { domain: string; mean: number; concepts: number }
export interface Weak { id: string; title: string; M: number }

export const dashboard = $state({
  status: 'loading' as 'loading' | 'ready' | 'error',
  domains: [] as DomainMastery[],
  weakest: [] as Weak[],
  streak: 0,
});

export async function loadDashboard(now = Date.now()): Promise<void> {
  dashboard.status = 'loading';
  await loadMap(now);
  if (map.status !== 'ready') { dashboard.status = 'error'; return; }
  const byDomain: Record<string, number[]> = {};
  for (const r of map.rows) (byDomain[r.domain] ??= []).push(r.M);
  dashboard.domains = Object.entries(byDomain)
    .map(([domain, ms]) => ({ domain, mean: ms.reduce((a, b) => a + b, 0) / ms.length, concepts: ms.length }))
    .sort((a, b) => a.domain.localeCompare(b.domain));
  // Only concepts with some review, lab, or teach-back; an unseen concept is not weak, it is not started.
  dashboard.weakest = map.rows
    .filter((r) => r.health !== 'unseen' && r.health !== 'locked')
    .map((r) => ({ id: r.id, title: r.title, M: r.M }))
    .sort((a, b) => a.M - b.M || a.id.localeCompare(b.id))
    .slice(0, 10);
  const reviews = await reviewsRepo(getDb()).all();
  dashboard.streak = streak(reviews.map((r) => r.timestamp), now, { rolloverHour: settings.rolloverHour });
  dashboard.status = 'ready';
}
