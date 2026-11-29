import Dexie, { type EntityTable } from 'dexie';
import type { SrsState, Rating } from '../core/srs/fsrs.ts';

export const SCHEMA_VERSION = 1;

export interface StoredCard extends SrsState {
  cardId: string;
  suspended: boolean;
  /** Study-day date (YYYY-MM-DD) until which the card is buried, or null. */
  buriedUntil: string | null;
}
export interface ReviewRow {
  id?: number;
  cardId: string;
  timestamp: number;
  rating: Rating;
  responseMs: number;
  /** Pre-answer confidence, 1 to 5, or null (SRS-04). */
  confidence: number | null;
}
export interface TeachbackRow {
  id?: number; conceptId: string; timestamp: number; text: string;
  keyPointHits: number[]; misconceptionHits: number[]; score: number;
}
export interface LabRunRow {
  id?: number; labId: string; seed: number; startedAt: number; finishedAt: number | null;
  hintsUsed: number; resets: number; objectiveResults: Record<string, boolean>;
  transcript?: unknown[]; postmortem?: unknown;
}
export interface SnapshotRow { date: string; masteryByConcept: Record<string, number>; meanR: number }
export interface OutageRow { id?: number; kind: 'link' | 'node'; target: string; raisedAt: number; clearedAt: number | null }
export interface PlanRow { id: string; yaml: string; createdAt: number }
export interface SettingRow { key: string; value: unknown }
export interface MetaRow { key: string; value: unknown }

export type NullRouteDb = Dexie & {
  cards: EntityTable<StoredCard, 'cardId'>;
  reviews: EntityTable<ReviewRow, 'id'>;
  teachbacks: EntityTable<TeachbackRow, 'id'>;
  labRuns: EntityTable<LabRunRow, 'id'>;
  snapshots: EntityTable<SnapshotRow, 'date'>;
  outages: EntityTable<OutageRow, 'id'>;
  plans: EntityTable<PlanRow, 'id'>;
  settings: EntityTable<SettingRow, 'key'>;
  meta: EntityTable<MetaRow, 'key'>;
};

let defaultName = 'nullroute';
/** dev:demo switches every later openDb() call to its own database (DEV-01). */
export function setDefaultDbName(name: string): void { defaultName = name; }

export function openDb(name = defaultName): NullRouteDb {
  const db = new Dexie(name) as NullRouteDb;
  db.version(1).stores({
    cards: 'cardId, due',
    reviews: '++id, cardId, timestamp',
    teachbacks: '++id, conceptId, timestamp',
    labRuns: '++id, labId, startedAt',
    snapshots: 'date',
    outages: '++id, target, raisedAt',
    plans: 'id',
    settings: 'key',
    meta: 'key',
  });
  db.on('populate', (tx) => { void tx.table('meta').put({ key: 'schemaVersion', value: SCHEMA_VERSION }); });
  return db;
}
