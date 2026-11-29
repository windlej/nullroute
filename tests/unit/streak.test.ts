import { describe, it, expect } from 'vitest';
import { streak } from '../../src/core/scoring/streak.ts';

const DAY = 86_400_000;
// 2026-11-28 12:00 UTC; with offset 0 and rollover 4 this is study day 2026-11-28.
const NOW = Date.parse('2026-11-28T12:00:00Z');
const at = (daysAgo: number, hour = 12) => Date.parse('2026-11-28T00:00:00Z') - daysAgo * DAY + hour * 3_600_000;
const o = { rolloverHour: 4, utcOffsetMinutes: 0 };

describe('streak (SCR-04c)', () => {
  it('counts consecutive study days ending today', () => {
    expect(streak([at(0), at(1), at(2)], NOW, o)).toBe(3);
  });
  it('a streak that ends with the previous study day still counts', () => {
    expect(streak([at(1), at(2), at(3), at(4)], NOW, o)).toBe(4);
  });
  it('a gap ends the streak', () => {
    expect(streak([at(0), at(1), at(3), at(4)], NOW, o)).toBe(2);
  });
  it('is 0 when the latest review is two study days back', () => {
    expect(streak([at(2), at(3)], NOW, o)).toBe(0);
  });
  it('is 0 with no reviews', () => {
    expect(streak([], NOW, o)).toBe(0);
  });
  it('many reviews on one day count once', () => {
    expect(streak([at(0, 9), at(0, 10), at(0, 15)], NOW, o)).toBe(1);
  });
  it('a review at 03:30 belongs to the previous study day', () => {
    // 03:30 today is study day 11-27, so with no other reviews the streak ends with the previous day: 1
    expect(streak([at(0, 3.5)], NOW, o)).toBe(1);
    // and 03:30 today plus a review yesterday noon are the same study day, so the streak is 1, not 2
    expect(streak([at(0, 3.5), at(1)], NOW, o)).toBe(1);
  });
  it('unsorted input gives the same result', () => {
    expect(streak([at(2), at(0), at(1)], NOW, o)).toBe(3);
  });
});
