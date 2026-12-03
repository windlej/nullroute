import { describe, it, expect } from 'vitest';
import { teachbackLadder, LADDER_DAYS } from '../../src/core/scoring/ladder.ts';

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 0, 1);
const tb = (day: number, score: number, misconceptionHits = 0) => ({ timestamp: T0 + day * DAY, score, misconceptionHits });

describe('teach-back ladder (SCR-09)', () => {
  it('uses the steps 1, 7, 30, 90', () => {
    expect(LADDER_DAYS).toEqual([1, 7, 30, 90]);
  });
  it('gives no step and not due with no history', () => {
    expect(teachbackLadder([], T0)).toEqual({ step: null, next: null, due: false, misconception: false });
  });
  it('sets step 1 on the first teach-back, due one day later', () => {
    const l = teachbackLadder([tb(0, 0.8)], T0 + 1000);
    expect(l.step).toBe(1);
    expect(l.next).toBe(T0 + DAY);
    expect(l.due).toBe(false);
    expect(teachbackLadder([tb(0, 0.8)], T0 + DAY).due).toBe(true);
  });
  it('climbs on passing scores and stays at 90', () => {
    const h = [tb(0, 0.8), tb(1, 0.7), tb(8, 0.6), tb(38, 0.9), tb(128, 1)];
    expect(teachbackLadder(h.slice(0, 2), T0).step).toBe(7);
    expect(teachbackLadder(h.slice(0, 3), T0).step).toBe(30);
    expect(teachbackLadder(h.slice(0, 4), T0).step).toBe(90);
    const top = teachbackLadder(h, T0);
    expect(top.step).toBe(90);
    expect(top.next).toBe(T0 + (128 + 90) * DAY);
  });
  it('resets to step 1 on a score below 0.6', () => {
    const l = teachbackLadder([tb(0, 0.8), tb(1, 0.9), tb(8, 0.59)], T0);
    expect(l.step).toBe(1);
    expect(l.next).toBe(T0 + 9 * DAY);
  });
  it('orders by timestamp, not array order', () => {
    expect(teachbackLadder([tb(8, 0.5), tb(0, 0.8), tb(1, 0.9)], T0).step).toBe(1);
  });
  it('flags a misconception on the latest teach-back only', () => {
    expect(teachbackLadder([tb(0, 0.5, 1)], T0).misconception).toBe(true);
    expect(teachbackLadder([tb(0, 0.5, 1), tb(1, 0.8, 0)], T0).misconception).toBe(false);
  });
});
