/** Injectable clock, in epoch milliseconds, so scheduling is testable (SRS-01). */
export interface Clock { now(): number }
export interface FixedClock extends Clock { set(ms: number): void }

export const systemClock: Clock = { now: () => Date.now() };

export function fixedClock(ms: number): FixedClock {
  let t = ms;
  return { now: () => t, set: (v) => { t = v; } };
}
