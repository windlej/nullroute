import { z } from 'zod';

const Rows = z.array(z.looseObject({}));

/** Versioned progress export (DAT-02a, DAT-02d). Tables mirror the Dexie tables in design.md. */
export const ProgressExportSchema = z.strictObject({
  schemaVersion: z.number().int().positive(),
  contentHash: z.string().min(1),
  exportedAt: z.string().min(1),
  tables: z.strictObject({
    cards: Rows,
    reviews: Rows,
    teachbacks: Rows,
    labRuns: Rows,
    snapshots: Rows,
    outages: Rows,
    plans: Rows,
    settings: Rows,
  }),
});
export type ProgressExport = z.infer<typeof ProgressExportSchema>;
