import type { NullRouteDb, TeachbackRow } from '../db.ts';

export function teachbacksRepo(db: NullRouteDb) {
  return {
    add: (row: Omit<TeachbackRow, 'id'>) => db.teachbacks.add(row),
    forConcept: (conceptId: string) => db.teachbacks.where('conceptId').equals(conceptId).sortBy('timestamp'),
    async latest(conceptId: string): Promise<TeachbackRow | undefined> {
      const rows = await db.teachbacks.where('conceptId').equals(conceptId).sortBy('timestamp');
      return rows[rows.length - 1];
    },
    all: () => db.teachbacks.toArray(),
  };
}
