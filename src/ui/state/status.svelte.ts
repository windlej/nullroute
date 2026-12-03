// Live values for the status strip and the ticker band (VOX-08). Values only, no copy.
import { map } from './map.svelte.ts';
import { outages } from './outages.svelte.ts';
import { dashboard, loadDashboard } from './dashboard.svelte.ts';

export interface Readout { id: 'due' | 'outages' | 'blast' | 'streak' | 'testimony'; value: number }

export function readouts(): Readout[] {
  const due = map.rows.reduce((n, r) => n + r.due, 0);
  const blast = outages.active.reduce((m, o) => Math.max(m, o.blastRadius), 0);
  return [
    { id: 'due', value: due },
    { id: 'outages', value: outages.active.length },
    { id: 'blast', value: blast },
    { id: 'streak', value: dashboard.streak },
    // Teach-backs whose ladder date has passed (SCR-09b).
    { id: 'testimony', value: map.rows.filter((r) => r.ladder.due).length },
  ];
}

export async function refreshStatus(): Promise<void> {
  await loadDashboard();
}
