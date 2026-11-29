import type { ProgressExport } from '../core/schema/index.ts';
import { SCHEMA_VERSION } from './db.ts';

export interface Migration { from: number; to: number; run: (e: ProgressExport) => ProgressExport }

/** Version 1 is the first export version, so there is nothing to migrate yet (DAT-02c). */
export const MIGRATIONS: Migration[] = [];

export function migrate(exp: ProgressExport, target: number = SCHEMA_VERSION, steps: Migration[] = MIGRATIONS): ProgressExport {
  let cur = exp;
  while (cur.schemaVersion < target) {
    const step = steps.find((s) => s.from === cur.schemaVersion);
    if (!step) throw new Error(`no migration from version ${cur.schemaVersion} to ${cur.schemaVersion + 1}`);
    cur = { ...step.run(cur), schemaVersion: step.to };
  }
  return cur;
}
