// Persisted settings (STY-01, STY-02, SRS-02, SCR-01, PLT-02c). Stored in the `settings` table.
import { openDb, type NullRouteDb } from '../../data/db.ts';
import { settingsRepo } from '../../data/repositories/settings.ts';
import { DEFAULT_WEIGHTS } from '../../core/scoring/mastery.ts';
import { preferences, type Intensity } from './preferences.svelte.ts';

export const settings = $state({
  reviewCap: 100,
  newCap: 10,
  rolloverHour: 4,
  weights: { ...DEFAULT_WEIGHTS },
  enabledPlatforms: ['linux', 'frr'] as string[],
  loaded: false,
});

let db: NullRouteDb | null = null;
let touched = false;
let firstRun = true;
export function getDb(): NullRouteDb {
  db ??= openDb();
  return db;
}

const num = (v: unknown, fallback: number, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

export async function loadSettings(): Promise<void> {
  if (settings.loaded) return;
  try {
    const s = settingsRepo(getDb());
    settings.reviewCap = num(await s.get('reviewCap', 100), 100, 0, 9999);
    settings.newCap = num(await s.get('newCap', 10), 10, 0, 9999);
    settings.rolloverHour = Math.round(num(await s.get('rolloverHour', 4), 4, 0, 23));
    const w = await s.get<{ r: number; l: number; t: number }>('weights', { ...DEFAULT_WEIGHTS });
    settings.weights = { r: num(w.r, 0.5, 0, 1), l: num(w.l, 0.3, 0, 1), t: num(w.t, 0.2, 0, 1) };
    settings.enabledPlatforms = await s.get<string[]>('enabledPlatforms', ['linux', 'frr']);
    const intensity = await s.get<number>('intensity', 1);
    const plain = await s.get('plainLabels', false);
    if (!touched) {
      preferences.intensity = (intensity === 0 || intensity === 1 || intensity === 2 ? intensity : 1) as Intensity;
      preferences.plainLabels = plain;
    }
  } catch {
    // Storage unavailable: keep the defaults for this session.
  }
  settings.loaded = true;
  if (touched) {
    // The user changed an appearance setting before the stored values arrived; theirs wins.
    void saveSetting('intensity', preferences.intensity);
    void saveSetting('plainLabels', preferences.plainLabels);
  }
}

/** Writes a setting. Call after the value in `settings` or `preferences` has changed. */
export async function saveSetting(key: string, value: unknown): Promise<void> {
  if (!settings.loaded) return;
  try { await settingsRepo(getDb()).set(key, value); } catch { /* storage unavailable */ }
}

if (typeof document !== 'undefined') {
  // Persist the appearance preferences once the stored values have been read.
  $effect.root(() => {
    $effect(() => {
      const intensity = preferences.intensity;
      const plain = preferences.plainLabels;
      if (firstRun) { firstRun = false; return; }
      if (!settings.loaded) { touched = true; return; }
      void saveSetting('intensity', intensity);
      void saveSetting('plainLabels', plain);
    });
  });
}
