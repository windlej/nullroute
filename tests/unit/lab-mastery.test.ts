import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { openDb } from '../../src/data/db.ts';
import { labRunsRepo } from '../../src/data/repositories/labRuns.ts';
import { conceptMastery, DEFAULT_WEIGHTS } from '../../src/core/scoring/mastery.ts';
import { newCardState, reviewCard } from '../../src/core/srs/fsrs.ts';
import { fixedClock } from '../../src/core/srs/clock.ts';

const T0 = Date.parse('2026-11-28T12:00:00Z');
const card = { platform: 'any' as const, suspended: false, state: reviewCard(newCardState(T0), 'easy', fixedClock(T0)).state };
const labConcepts = { 'lab-dead-air': ['c1', 'c2'] };

describe('lab score feeds mastery (SCR-01)', () => {
  it('completing a lab raises M by exactly its weighted L contribution for each listed concept', async () => {
    const repo = labRunsRepo(openDb('nr-labmastery-1'));
    const base = (id: string, runs: Awaited<ReturnType<typeof repo.all>>) => conceptMastery(
      { conceptId: id, cards: [card], labRuns: runs, labConcepts, teachback: null }, { now: T0 });
    const before = ['c1', 'c2', 'c3'].map((id) => base(id, []));
    await repo.add({ labId: 'lab-dead-air', seed: 1, startedAt: T0 - 1000, finishedAt: T0, hintsUsed: 2, resets: 0, objectiveResults: { o1: true } });
    const runs = await repo.all();
    const after = ['c1', 'c2', 'c3'].map((id) => base(id, runs));
    // R is about 1, L goes 0 -> 0.8 with two hints. M = (0.5 R + 0.3 L) / 0.8 with T absent.
    for (const i of [0, 1]) {
      const dM = after[i]!.M - before[i]!.M;
      expect(dM).toBeCloseTo((DEFAULT_WEIGHTS.l * 0.8) / (DEFAULT_WEIGHTS.r + DEFAULT_WEIGHTS.l), 10);
    }
    // c3 is not in the lab's concepts list, so it has no L component and does not change.
    expect(after[2]!.M).toBe(before[2]!.M);
    expect(after[2]!.L).toBeNull();
  });
  it('an unfinished run does not count, and the best completed run wins', async () => {
    const repo = labRunsRepo(openDb('nr-labmastery-2'));
    await repo.add({ labId: 'lab-dead-air', seed: 1, startedAt: T0, finishedAt: null, hintsUsed: 0, resets: 0, objectiveResults: {} });
    expect(await repo.completed()).toEqual([]);
    await repo.add({ labId: 'lab-dead-air', seed: 1, startedAt: T0, finishedAt: T0, hintsUsed: 3, resets: 0, objectiveResults: {} });
    await repo.add({ labId: 'lab-dead-air', seed: 2, startedAt: T0, finishedAt: T0, hintsUsed: 1, resets: 0, objectiveResults: {} });
    const m = conceptMastery({ conceptId: 'c1', cards: [], labRuns: await repo.all(), labConcepts, teachback: null }, { now: T0 });
    expect(m.L).toBeCloseTo(0.9, 10);
  });
});
