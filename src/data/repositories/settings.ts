import type { NullRouteDb } from '../db.ts';

export function settingsRepo(db: NullRouteDb) {
  return {
    async get<T>(key: string, fallback: T): Promise<T> {
      const row = await db.settings.get(key);
      return row === undefined ? fallback : (row.value as T);
    },
    async set(key: string, value: unknown): Promise<void> {
      await db.settings.put({ key, value });
    },
    all: () => db.settings.toArray(),
  };
}
