import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { openDb } from '../../src/data/db.ts';
import { exportProgress } from '../../src/data/export.ts';
import { importProgress, ImportError } from '../../src/data/import.ts';
import { migrate, type Migration } from '../../src/data/migrations.ts';
import { ProgressExportSchema } from '../../src/core/schema/index.ts';

const fixture = (n: string) => JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../fixtures/exports', n), 'utf8'));
let n = 0;
const fresh = () => openDb(`nr-export-${n++}`);
const AT = '2026-11-28T10:00:00.000Z';

describe('export and import (DAT-02)', () => {
  it('round-trips: export, import into an empty database, export again', async () => {
    const a = fresh();
    await importProgress(a, fixture('v1.json'));
    const first = await exportProgress(a, 'hash-A', AT);
    const b = fresh();
    await importProgress(b, first);
    const second = await exportProgress(b, 'hash-A', AT);
    expect(second).toEqual(first);
    expect(first.tables.cards).toHaveLength(1);
    expect(first.tables.reviews[0]).toMatchObject({ id: 1, rating: 'good', confidence: 3 });
  });

  it('the export validates against the schema and records the version and content hash (DAT-02a, DAT-02d)', async () => {
    const out = await exportProgress(fresh(), 'abc123', AT);
    expect(ProgressExportSchema.safeParse(out).success).toBe(true);
    expect(out.schemaVersion).toBe(1);
    expect(out.contentHash).toBe('abc123');
  });

  it('import replaces existing progress', async () => {
    const db = fresh();
    await db.settings.put({ key: 'stale', value: true });
    await importProgress(db, fixture('v1.json'));
    expect((await db.settings.toArray()).map((s) => s.key)).toEqual(['newCap']);
  });

  it('reports whether the content hash matches the loaded bundle', async () => {
    const r = await importProgress(fresh(), fixture('v1.json'), 'other-hash');
    expect(r.contentHashMatches).toBe(false);
    const r2 = await importProgress(fresh(), fixture('v1.json'), 'fixturehash0001');
    expect(r2.contentHashMatches).toBe(true);
  });

  it('rejects a file with no schemaVersion, naming the field', async () => {
    const bad = fixture('v1.json');
    delete bad.schemaVersion;
    await expect(importProgress(fresh(), bad)).rejects.toThrow(/schemaVersion/);
    await expect(importProgress(fresh(), bad)).rejects.toBeInstanceOf(ImportError);
  });

  it('rejects a file from a newer version than the app supports', async () => {
    const newer = { ...fixture('v1.json'), schemaVersion: 99 };
    await expect(importProgress(fresh(), newer)).rejects.toThrow(/version 99/);
  });

  it('a failed import leaves existing data alone', async () => {
    const db = fresh();
    await db.settings.put({ key: 'keep', value: 1 });
    await expect(importProgress(db, { nonsense: true })).rejects.toBeInstanceOf(ImportError);
    expect(await db.settings.count()).toBe(1);
  });
});

describe('migrations (DAT-02c)', () => {
  // Version 1 is the first version, so the real list is empty. These steps stand in for a future v2 and v3.
  const steps: Migration[] = [
    { from: 1, to: 2, run: (e) => ({ ...e, tables: { ...e.tables, reviews: e.tables.reviews.map((r) => ({ ...r, source: 'import' })) } }) },
    { from: 2, to: 3, run: (e) => ({ ...e, tables: { ...e.tables, settings: [...e.tables.settings, { key: 'migrated', value: true }] } }) },
  ];
  it('runs each step in order from the file version to the current one', () => {
    const out = migrate(fixture('v1.json'), 3, steps);
    expect(out.schemaVersion).toBe(3);
    expect(out.tables.reviews[0]).toMatchObject({ source: 'import' });
    expect(out.tables.settings.map((s) => s.key)).toEqual(['newCap', 'migrated']);
  });
  it('does nothing when the file is current', () => {
    const e = fixture('v1.json');
    expect(migrate(e, 1, steps)).toEqual(e);
  });
  it('fails when a step is missing', () => {
    expect(() => migrate(fixture('v1.json'), 3, [steps[1]!])).toThrow(/no migration from version 1/);
  });
  it('import runs migrations from an older file when the app is newer', async () => {
    const db = fresh();
    await importProgress(db, fixture('v1.json'), undefined, { currentVersion: 2, migrations: [steps[0]!] });
    expect((await db.reviews.toArray())[0]).toMatchObject({ source: 'import' });
  });
});
