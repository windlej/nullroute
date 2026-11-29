import { describe, it, expect } from 'vitest';
import { buildQueue, type QueueCard } from '../../src/core/srs/queue.ts';
import { studyDay, studyDayEnd } from '../../src/core/srs/study-day.ts';
import { newCardState, reviewCard } from '../../src/core/srs/fsrs.ts';
import { fixedClock } from '../../src/core/srs/clock.ts';

const NOW = Date.parse('2026-11-28T12:00:00Z');
const DAY = 86_400_000;
const opts = { now: NOW, utcOffsetMinutes: 0, rolloverHour: 4 };
const caps = { reviews: 100, newCards: 10 };

function due(id: string, concept: string, platform: QueueCard['platform'] = 'any', ageDays = 1): QueueCard {
  const s = reviewCard(newCardState(NOW - 10 * DAY), 'good', fixedClock(NOW - 10 * DAY)).state;
  return { cardId: id, conceptId: concept, platform, state: { ...s, due: NOW - ageDays * DAY } };
}
const fresh = (id: string, concept: string, platform: QueueCard['platform'] = 'any'): QueueCard => ({ cardId: id, conceptId: concept, platform, state: null });
const both = ['linux', 'frr'] as const;

describe('study day (rollover hour)', () => {
  it('a review at 03:30 counts toward the previous study day', () => {
    expect(studyDay(Date.parse('2026-11-28T03:30:00Z'), 4, 0)).toBe('2026-11-27');
    expect(studyDay(Date.parse('2026-11-28T04:00:00Z'), 4, 0)).toBe('2026-11-28');
    expect(studyDay(Date.parse('2026-11-28T23:59:00Z'), 4, 0)).toBe('2026-11-28');
  });
  it('uses local time through the offset', () => {
    // 02:00 UTC is 21:00 the previous day at UTC-5
    expect(studyDay(Date.parse('2026-11-28T09:00:00Z'), 4, -300)).toBe('2026-11-28');
    expect(studyDay(Date.parse('2026-11-28T08:00:00Z'), 4, -300)).toBe('2026-11-27');
  });
  it('studyDayEnd is the next rollover', () => {
    expect(studyDayEnd(Date.parse('2026-11-28T12:00:00Z'), 4, 0)).toBe(Date.parse('2026-11-29T04:00:00Z'));
    expect(studyDayEnd(Date.parse('2026-11-28T03:00:00Z'), 4, 0)).toBe(Date.parse('2026-11-28T04:00:00Z'));
  });
  it('the rollover hour is configurable', () => {
    expect(studyDay(Date.parse('2026-11-28T05:30:00Z'), 6, 0)).toBe('2026-11-27');
  });
});

describe('queue caps (SRS-02)', () => {
  it('150 due and 20 new give 100 reviews then 10 new', () => {
    const cards = [
      ...Array.from({ length: 150 }, (_, i) => due(`d${i}`, `c${i % 40}`)),
      ...Array.from({ length: 20 }, (_, i) => fresh(`n${i}`, `c${i % 40}`)),
    ];
    const q = buildQueue(cards, { ...opts, caps, enabledPlatforms: both });
    expect(q.reviews).toHaveLength(100);
    expect(q.newCards).toHaveLength(10);
    expect(q.dueCount).toBe(150);
  });
  it('caps of 5 and 2 give 5 reviews then 2 new', () => {
    const cards = [
      ...Array.from({ length: 12 }, (_, i) => due(`d${i}`, `c${i}`)),
      ...Array.from({ length: 6 }, (_, i) => fresh(`n${i}`, `c${i + 20}`)),
    ];
    const q = buildQueue(cards, { ...opts, caps: { reviews: 5, newCards: 2 }, enabledPlatforms: both });
    expect([q.reviews.length, q.newCards.length]).toEqual([5, 2]);
  });
  it('the most overdue cards come first', () => {
    const q = buildQueue([due('recent', 'a', 'any', 1), due('old', 'b', 'any', 5)], { ...opts, caps, enabledPlatforms: both });
    expect(q.reviews).toEqual(['old', 'recent']);
  });
  it('a card due later the same study day is due; one due tomorrow is not', () => {
    const later: QueueCard = { ...due('later', 'a'), state: { ...due('x', 'a').state!, due: NOW + 3 * 3_600_000 } };
    const tomorrow: QueueCard = { ...due('tmr', 'b'), state: { ...due('x', 'a').state!, due: NOW + 20 * 3_600_000 } };
    const q = buildQueue([later, tomorrow], { ...opts, caps, enabledPlatforms: both });
    expect(q.reviews).toEqual(['later']);
  });
});

describe('interleave (SRS-03)', () => {
  it('never yields more than three in a row from one concept', () => {
    const cards = [
      ...Array.from({ length: 10 }, (_, i) => due(`a${i}`, 'A', 'any', 10 - i)),
      ...Array.from({ length: 6 }, (_, i) => due(`o${i}`, `O${i % 3}`, 'any', 0.5)),
    ];
    const q = buildQueue(cards, { ...opts, caps, enabledPlatforms: both });
    const byId = new Map(cards.map((c) => [c.cardId, c.conceptId]));
    let run = 0, prev = '', max = 0;
    for (const id of q.order) {
      const c = byId.get(id)!;
      run = c === prev ? run + 1 : 1;
      prev = c;
      max = Math.max(max, run);
    }
    expect(q.order).toHaveLength(16);
    expect(max).toBeLessThanOrEqual(3);
  });
  it('a concept filter lifts the limit', () => {
    const cards = Array.from({ length: 8 }, (_, i) => due(`a${i}`, 'A'));
    const q = buildQueue(cards, { ...opts, caps, enabledPlatforms: both, conceptFilter: 'A' });
    expect(q.order).toHaveLength(8);
  });
  it('a concept filter drops other concepts', () => {
    const q = buildQueue([due('a', 'A'), due('b', 'B')], { ...opts, caps, enabledPlatforms: both, conceptFilter: 'B' });
    expect(q.order).toEqual(['b']);
  });
});

describe('enabled platforms (PLT-06b)', () => {
  it('a card for a disabled platform is not queued or counted as due', () => {
    const cards = [due('l', 'A', 'linux'), due('f', 'B', 'frr'), due('any', 'C', 'any'), fresh('nf', 'D', 'frr')];
    const q = buildQueue(cards, { ...opts, caps, enabledPlatforms: ['linux'] });
    expect(q.order.sort()).toEqual(['any', 'l']);
    expect(q.dueCount).toBe(2);
    expect(q.newCards).toEqual([]);
  });
  it('platforms that are not shipped are never queued', () => {
    const q = buildQueue([due('i', 'A', 'ios')], { ...opts, caps, enabledPlatforms: both });
    expect(q.order).toEqual([]);
  });
});
