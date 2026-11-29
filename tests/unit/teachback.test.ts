import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { teachbackScore, MISCONCEPTION_PENALTY } from '../../src/core/scoring/teachback.ts';
import { openDb } from '../../src/data/db.ts';
import { teachbacksRepo } from '../../src/data/repositories/teachbacks.ts';

describe('teach-back score (SCR-03c)', () => {
  it('is hits over key points', () => {
    expect(teachbackScore({ keyPoints: 4, keyPointHits: 3, misconceptionHits: 0 })).toBeCloseTo(0.75, 10);
    expect(teachbackScore({ keyPoints: 2, keyPointHits: 2, misconceptionHits: 0 })).toBe(1);
  });
  it('subtracts 0.1 per misconception ticked', () => {
    expect(MISCONCEPTION_PENALTY).toBe(0.1);
    expect(teachbackScore({ keyPoints: 2, keyPointHits: 1, misconceptionHits: 1 })).toBeCloseTo(0.4, 10);
    expect(teachbackScore({ keyPoints: 2, keyPointHits: 2, misconceptionHits: 3 })).toBeCloseTo(0.7, 10);
  });
  it('floors at 0', () => {
    expect(teachbackScore({ keyPoints: 2, keyPointHits: 0, misconceptionHits: 2 })).toBe(0);
    expect(teachbackScore({ keyPoints: 5, keyPointHits: 1, misconceptionHits: 5 })).toBe(0);
  });
  it('a rubric with no key points scores 0', () => {
    expect(teachbackScore({ keyPoints: 0, keyPointHits: 0, misconceptionHits: 0 })).toBe(0);
  });
});

describe('teach-back storage (SCR-03c)', () => {
  it('stores text, ticks, score, and timestamp, and returns the latest per concept', async () => {
    const repo = teachbacksRepo(openDb('nr-teachback-1'));
    await repo.add({ conceptId: 'c1', timestamp: 1000, text: 'first', keyPointHits: [0], misconceptionHits: [], score: 0.5 });
    await repo.add({ conceptId: 'c1', timestamp: 2000, text: 'second', keyPointHits: [0, 1], misconceptionHits: [0], score: 0.9 });
    await repo.add({ conceptId: 'c2', timestamp: 3000, text: 'other', keyPointHits: [], misconceptionHits: [], score: 0 });
    const latest = await repo.latest('c1');
    expect(latest).toMatchObject({ text: 'second', keyPointHits: [0, 1], misconceptionHits: [0], score: 0.9, timestamp: 2000 });
    expect(await repo.latest('none')).toBeUndefined();
    expect(await repo.forConcept('c1')).toHaveLength(2);
  });
});
