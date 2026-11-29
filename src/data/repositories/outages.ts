import type { NullRouteDb } from '../db.ts';
import type { OutageChanges } from '../../core/scoring/outages.ts';

const keyOf = (kind: string, target: string) => `${kind}:${target}`;

export function outagesRepo(db: NullRouteDb) {
  const active = async () => (await db.outages.toArray()).filter((o) => o.clearedAt === null);
  return {
    active,
    all: () => db.outages.toArray(),
    /** Writes raise and clear transitions (MAP-04a). */
    async apply(changes: OutageChanges, now: number): Promise<void> {
      await db.transaction('rw', db.outages, async () => {
        for (const o of changes.raised) await db.outages.add({ kind: o.kind, target: o.target, raisedAt: now, clearedAt: null });
        if (changes.cleared.length) {
          for (const row of await active()) {
            if (changes.cleared.includes(keyOf(row.kind, row.target))) await db.outages.update(row.id!, { clearedAt: now });
          }
        }
      });
    },
  };
}
