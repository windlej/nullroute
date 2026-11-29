import { createEmptyCard, fsrs, Rating as FsrsRating, State, type Card } from 'ts-fsrs';
import type { Clock } from './clock.ts';

export type Rating = 'again' | 'hard' | 'good' | 'easy';

/** FSRS card state with times in epoch milliseconds, so it stores and exports as plain JSON. */
export interface SrsState {
  due: number;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  learningSteps: number;
  /** 0 New, 1 Learning, 2 Review, 3 Relearning (ts-fsrs State). */
  state: number;
  lastReview: number | null;
}

// Fuzz is off so the schedule is deterministic.
const scheduler = fsrs({ enable_fuzz: false });

const GRADE: Record<Rating, FsrsRating.Again | FsrsRating.Hard | FsrsRating.Good | FsrsRating.Easy> = {
  again: FsrsRating.Again, hard: FsrsRating.Hard, good: FsrsRating.Good, easy: FsrsRating.Easy,
};

function toCard(s: SrsState): Card {
  return {
    due: new Date(s.due), stability: s.stability, difficulty: s.difficulty, elapsed_days: s.elapsedDays,
    scheduled_days: s.scheduledDays, reps: s.reps, lapses: s.lapses, learning_steps: s.learningSteps,
    state: s.state as State, last_review: s.lastReview === null ? undefined : new Date(s.lastReview),
  };
}

function fromCard(c: Card): SrsState {
  return {
    due: c.due.getTime(), stability: c.stability, difficulty: c.difficulty, elapsedDays: c.elapsed_days,
    scheduledDays: c.scheduled_days, reps: c.reps, lapses: c.lapses, learningSteps: c.learning_steps,
    state: c.state, lastReview: c.last_review ? c.last_review.getTime() : null,
  };
}

export function newCardState(now: number): SrsState {
  return fromCard(createEmptyCard(new Date(now)));
}

export function reviewCard(state: SrsState, rating: Rating, clock: Clock): { state: SrsState; reviewedAt: number } {
  const now = clock.now();
  const { card } = scheduler.next(toCard(state), new Date(now), GRADE[rating]);
  return { state: fromCard(card), reviewedAt: now };
}

/** Retrievability at `now`. A card that was never reviewed counts 0 (scoring.md). */
export function retrievability(state: SrsState, now: number): number {
  if (state.state === State.New || state.lastReview === null) return 0;
  return scheduler.get_retrievability(toCard(state), new Date(now), false);
}
