import type { ProgressExport } from '../core/schema/index.ts';
import { SCHEMA_VERSION, type NullRouteDb } from './db.ts';

/** All progress as versioned JSON, stamped with the content hash of the loaded bundle (DAT-02a, DAT-02d). */
export async function exportProgress(db: NullRouteDb, contentHash: string, exportedAt = new Date().toISOString()): Promise<ProgressExport> {
  const [cards, reviews, teachbacks, labRuns, snapshots, outages, plans, settings] = await Promise.all([
    db.cards.toArray(), db.reviews.toArray(), db.teachbacks.toArray(), db.labRuns.toArray(),
    db.snapshots.toArray(), db.outages.toArray(), db.plans.toArray(), db.settings.toArray(),
  ]);
  return {
    schemaVersion: SCHEMA_VERSION,
    contentHash,
    exportedAt,
    tables: {
      cards, reviews, teachbacks, labRuns, snapshots, outages, plans, settings,
    } as unknown as ProgressExport['tables'],
  };
}
