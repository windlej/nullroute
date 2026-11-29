// dev:demo progress (DEV-01). Loaded only when Vite runs in demo mode; production builds drop this module.
import type { ProgressExport } from '../core/schema/index.ts';
import { importProgress } from './import.ts';
import { SCHEMA_VERSION, type NullRouteDb } from './db.ts';

export const DEMO_DB_NAME = 'nullroute-demo';
const DAY = 86_400_000;

export interface DemoFixture {
  fixture: boolean;
  cards: { cardId: string; reviewedDaysAgo: number; stability: number; dueInDays: number }[];
  reviews: { cardId: string; daysAgo: number; rating: string }[];
  labRuns: { labId: string; finishedDaysAgo: number; hintsUsed: number }[];
  teachbacks: { conceptId: string; daysAgo: number; score: number }[];
  settings: { key: string; value: unknown }[];
}

/** Turns the relative fixture into a progress export anchored at `now`. */
export function buildDemoExport(f: DemoFixture, now: number, contentHash: string): ProgressExport {
  const ago = (d: number) => now - d * DAY;
  return {
    schemaVersion: SCHEMA_VERSION,
    contentHash,
    exportedAt: new Date(now).toISOString(),
    tables: {
      cards: f.cards.map((c) => ({
        cardId: c.cardId, due: now + c.dueInDays * DAY, stability: c.stability, difficulty: 5,
        elapsedDays: c.reviewedDaysAgo, scheduledDays: Math.max(1, Math.round(c.stability)), reps: 3, lapses: 0,
        learningSteps: 0, state: 2, lastReview: ago(c.reviewedDaysAgo), suspended: false, buriedUntil: null,
      })),
      reviews: f.reviews.map((r) => ({ cardId: r.cardId, timestamp: ago(r.daysAgo), rating: r.rating, responseMs: 4000, confidence: null })),
      teachbacks: f.teachbacks.map((t) => ({ conceptId: t.conceptId, timestamp: ago(t.daysAgo), text: 'fixture', keyPointHits: [], misconceptionHits: [], score: t.score })),
      labRuns: f.labRuns.map((r) => ({
        labId: r.labId, seed: 1, startedAt: ago(r.finishedDaysAgo) - 600_000, finishedAt: ago(r.finishedDaysAgo),
        hintsUsed: r.hintsUsed, resets: 0, objectiveResults: {},
      })),
      snapshots: [],
      outages: [],
      plans: [],
      settings: f.settings,
    },
  };
}

/** Loads the fixture when the database has no cards. Returns true when it seeded. */
export async function seedDemo(db: NullRouteDb, now: number, contentHash: string, f?: DemoFixture): Promise<boolean> {
  if ((await db.cards.count()) > 0) return false;
  const fixture = f ?? ((await import('../../fixtures/progress/demo.json')).default as DemoFixture);
  await importProgress(db, buildDemoExport(fixture, now, contentHash));
  return true;
}
