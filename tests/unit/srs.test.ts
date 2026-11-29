import { describe, it, expect } from 'vitest';
import { createEmptyCard, fsrs, Rating as FRating } from 'ts-fsrs';
import { newCardState, reviewCard, retrievability, type Rating } from '../../src/core/srs/fsrs.ts';
import { fixedClock, systemClock } from '../../src/core/srs/clock.ts';

const T0 = Date.parse('2026-11-28T12:00:00Z');
const grade = { again: FRating.Again, hard: FRating.Hard, good: FRating.Good, easy: FRating.Easy } as const;
const ratings: Rating[] = ['again', 'hard', 'good', 'easy'];

describe('FSRS wrapper (SRS-01)', () => {
  it('Good on a new card schedules it later than Again', () => {
    const clock = fixedClock(T0);
    const good = reviewCard(newCardState(clock.now()), 'good', clock).state;
    const again = reviewCard(newCardState(clock.now()), 'again', clock).state;
    expect(good.due).toBeGreaterThan(again.due);
  });

  for (const r of ratings) {
    it(`${r} sets due, stability, and difficulty to the values ts-fsrs returns`, () => {
      const clock = fixedClock(T0);
      const ref = fsrs({ enable_fuzz: false }).next(createEmptyCard(new Date(T0)), new Date(T0), grade[r]).card;
      const got = reviewCard(newCardState(T0), r, clock).state;
      expect(got.due).toBe(ref.due.getTime());
      expect(got.stability).toBe(ref.stability);
      expect(got.difficulty).toBe(ref.difficulty);
    });
  }

  it('matches ts-fsrs on a second review a week later', () => {
    const f = fsrs({ enable_fuzz: false });
    const first = f.next(createEmptyCard(new Date(T0)), new Date(T0), FRating.Good).card;
    const later = T0 + 7 * 86_400_000;
    const ref = f.next(first, new Date(later), FRating.Hard).card;
    const s1 = reviewCard(newCardState(T0), 'good', fixedClock(T0)).state;
    const got = reviewCard(s1, 'hard', fixedClock(later)).state;
    expect([got.due, got.stability, got.difficulty]).toEqual([ref.due.getTime(), ref.stability, ref.difficulty]);
  });

  it('is deterministic', () => {
    const run = () => {
      let s = newCardState(T0);
      for (const [i, r] of (['good', 'good', 'again', 'easy', 'hard'] as Rating[]).entries()) {
        s = reviewCard(s, r, fixedClock(T0 + i * 3 * 86_400_000)).state;
      }
      return s;
    };
    expect(run()).toEqual(run());
  });

  it('counts lapses when a review card is rated Again', () => {
    let s = newCardState(T0);
    s = reviewCard(s, 'easy', fixedClock(T0)).state;
    s = reviewCard(s, 'easy', fixedClock(s.due)).state;
    s = reviewCard(s, 'easy', fixedClock(s.due)).state;
    const before = s.lapses;
    s = reviewCard(s, 'again', fixedClock(s.due)).state;
    expect(s.lapses).toBe(before + 1);
  });

  it('retrievability is 1 at review time and falls with time', () => {
    const s = reviewCard(newCardState(T0), 'good', fixedClock(T0)).state;
    expect(retrievability(s, T0)).toBeCloseTo(1, 5);
    expect(retrievability(s, T0 + 7 * 86_400_000)).toBeLessThan(retrievability(s, T0 + 86_400_000));
    expect(retrievability(newCardState(T0), T0)).toBe(0);
  });
});

describe('clock', () => {
  it('fixedClock returns its time and can advance', () => {
    const c = fixedClock(5);
    expect(c.now()).toBe(5);
    c.set(9);
    expect(c.now()).toBe(9);
  });
  it('systemClock returns the current time', () => {
    expect(Math.abs(systemClock.now() - Date.now())).toBeLessThan(1000);
  });
});
