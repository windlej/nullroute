import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { openDb, type NullRouteDb } from '../../src/data/db.ts';
import { cardsRepo } from '../../src/data/repositories/cards.ts';
import { reviewsRepo } from '../../src/data/repositories/reviews.ts';
import { settingsRepo } from '../../src/data/repositories/settings.ts';
import { findOrphans } from '../../src/data/orphans.ts';
import { newCardState } from '../../src/core/srs/fsrs.ts';

let n = 0;
let name = '';
let db: NullRouteDb;
beforeEach(() => { name = `nr-test-${n++}`; db = openDb(name); });

const T0 = Date.parse('2026-11-28T12:00:00Z');
const stored = (cardId: string) => ({ cardId, ...newCardState(T0), suspended: false, buriedUntil: null });

describe('Dexie schema and repositories (DAT-01)', () => {
  it('declares every table from design.md', () => {
    expect(db.tables.map((t) => t.name).sort()).toEqual(
      ['cards', 'labRuns', 'meta', 'outages', 'plans', 'reviews', 'settings', 'snapshots', 'teachbacks']);
  });

  it('writes a card, reloads the database, and reads it back', async () => {
    await cardsRepo(db).put(stored('c1'));
    db.close();
    const again = openDb(name);
    expect(await cardsRepo(again).get('c1')).toEqual(stored('c1'));
  });

  it('stores a review and reads it by card', async () => {
    const r = reviewsRepo(db);
    await r.add({ cardId: 'c1', timestamp: T0, rating: 'good', responseMs: 1200, confidence: 3 });
    await r.add({ cardId: 'c1', timestamp: T0 + 1, rating: 'again', responseMs: 900, confidence: null });
    await r.add({ cardId: 'c2', timestamp: T0 + 2, rating: 'easy', responseMs: 500, confidence: null });
    const rows = await r.forCard('c1');
    expect(rows.map((x) => x.rating)).toEqual(['good', 'again']);
    expect(rows[0]!.id).toBeTypeOf('number');
  });

  it('stores and reads settings, returning a default for a missing key', async () => {
    const s = settingsRepo(db);
    expect(await s.get('newCap', 10)).toBe(10);
    await s.set('newCap', 5);
    expect(await s.get('newCap', 10)).toBe(5);
  });

  it('records schemaVersion in meta', async () => {
    expect((await db.meta.get('schemaVersion'))?.value).toBe(1);
  });
});

describe('orphans (DAT-04)', () => {
  it('keeps a stored card whose ID is absent from the bundle and flags it', async () => {
    const repo = cardsRepo(db);
    await repo.put(stored('keep'));
    await repo.put(stored('gone'));
    const orphans = findOrphans(await repo.all(), new Set(['keep']));
    expect(orphans).toEqual(['gone']);
    expect(await repo.get('gone')).toBeDefined();
    expect(await repo.count()).toBe(2);
  });
  it('flags nothing when every stored ID is in the bundle', () => {
    expect(findOrphans([stored('a')], new Set(['a', 'b']))).toEqual([]);
  });
});
