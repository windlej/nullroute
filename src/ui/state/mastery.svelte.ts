// Lab runs as mastery input (SCR-01). The map reads these through the same scoring functions.
import { getDb } from './settings.svelte.ts';
import { labRunsRepo } from '../../data/repositories/labRuns.ts';
import type { LabRunLite } from '../../core/scoring/mastery.ts';

export async function loadLabRuns(): Promise<LabRunLite[]> {
  return (await labRunsRepo(getDb()).all()).map((r) => ({ labId: r.labId, hintsUsed: r.hintsUsed, finishedAt: r.finishedAt }));
}

/** Stores a finished lab run so that its score counts toward every concept the lab lists. */
export async function recordLabRun(run: { labId: string; seed: number; startedAt: number; hintsUsed: number; resets: number; objectiveResults: Record<string, boolean> }): Promise<void> {
  await labRunsRepo(getDb()).add({ ...run, finishedAt: Date.now() });
}
