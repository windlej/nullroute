import type { LabRunRow, NullRouteDb } from '../db.ts';

export function labRunsRepo(db: NullRouteDb) {
  return {
    add: (row: Omit<LabRunRow, 'id'>) => db.labRuns.add(row),
    all: () => db.labRuns.toArray(),
    completed: async () => (await db.labRuns.toArray()).filter((r) => r.finishedAt !== null),
    forLab: (labId: string) => db.labRuns.where('labId').equals(labId).toArray(),
  };
}
