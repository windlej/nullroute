import { ProgressExportSchema } from '../core/schema/index.ts';
import { SCHEMA_VERSION, type NullRouteDb } from './db.ts';
import { migrate, MIGRATIONS, type Migration } from './migrations.ts';

export class ImportError extends Error {}

export interface ImportOptions { currentVersion?: number; migrations?: Migration[] }
export interface ImportResult { rows: Record<string, number>; contentHash: string; contentHashMatches: boolean | null }

/** Replaces all progress with the file's contents (DAT-02b). Older files run through migrations first (DAT-02c). */
export async function importProgress(db: NullRouteDb, raw: unknown, loadedHash?: string, opts: ImportOptions = {}): Promise<ImportResult> {
  const current = opts.currentVersion ?? SCHEMA_VERSION;
  const parsed = ProgressExportSchema.safeParse(raw);
  if (!parsed.success) {
    const where = parsed.error.issues.map((i) => `${i.path.join('.') || '(file)'}: ${i.message}`).join('; ');
    throw new ImportError(`not a valid progress export: ${where}`);
  }
  if (parsed.data.schemaVersion > current) {
    throw new ImportError(`export is version ${parsed.data.schemaVersion}; this app supports up to version ${current}`);
  }
  let exp;
  try {
    exp = migrate(parsed.data, current, opts.migrations ?? MIGRATIONS);
  } catch (e) {
    throw new ImportError((e as Error).message);
  }
  const t = exp.tables;
  await db.transaction('rw', [db.cards, db.reviews, db.teachbacks, db.labRuns, db.snapshots, db.outages, db.plans, db.settings], async () => {
    await Promise.all([db.cards.clear(), db.reviews.clear(), db.teachbacks.clear(), db.labRuns.clear(), db.snapshots.clear(), db.outages.clear(), db.plans.clear(), db.settings.clear()]);
    await db.cards.bulkPut(t.cards as never[]);
    await db.reviews.bulkPut(t.reviews as never[]);
    await db.teachbacks.bulkPut(t.teachbacks as never[]);
    await db.labRuns.bulkPut(t.labRuns as never[]);
    await db.snapshots.bulkPut(t.snapshots as never[]);
    await db.outages.bulkPut(t.outages as never[]);
    await db.plans.bulkPut(t.plans as never[]);
    await db.settings.bulkPut(t.settings as never[]);
  });
  return {
    rows: Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v.length])),
    contentHash: exp.contentHash,
    contentHashMatches: loadedHash === undefined ? null : loadedHash === exp.contentHash,
  };
}
