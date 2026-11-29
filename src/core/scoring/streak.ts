import { studyDay, localOffsetMinutes } from '../srs/study-day.ts';

const DAY = 86_400_000;

export interface StreakOptions { rolloverHour?: number; utcOffsetMinutes?: number }

/**
 * Consecutive study days, ending with the current or the previous study day, that each have at least
 * one review (SCR-04c).
 */
export function streak(reviewTimestamps: number[], now: number, o: StreakOptions = {}): number {
  const rollover = o.rolloverHour ?? 4;
  const offset = o.utcOffsetMinutes ?? localOffsetMinutes(now);
  const days = new Set(reviewTimestamps.map((t) => studyDay(t, rollover, offset)));
  const dayBefore = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) - DAY).toISOString().slice(0, 10);
  let cursor = studyDay(now, rollover, offset);
  if (!days.has(cursor)) cursor = dayBefore(cursor);
  let n = 0;
  while (days.has(cursor)) { n += 1; cursor = dayBefore(cursor); }
  return n;
}
