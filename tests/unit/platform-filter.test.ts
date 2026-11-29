import { describe, it, expect } from 'vitest';
import { conceptMastery } from '../../src/core/scoring/mastery.ts';
import { conceptR } from '../../src/core/scoring/retrievability.ts';
import { newCardState, reviewCard } from '../../src/core/srs/fsrs.ts';
import { fixedClock } from '../../src/core/srs/clock.ts';

const T0 = Date.parse('2026-11-28T12:00:00Z');
const DAY = 86_400_000;
const reviewed = (ageDays: number) => reviewCard(newCardState(T0 - ageDays * DAY), 'good', fixedClock(T0 - ageDays * DAY)).state;

describe('disabled platforms leave R, R_seen, and M (PLT-06c)', () => {
  const cards = [
    { platform: 'linux' as const, suspended: false, state: reviewed(1) },
    { platform: 'frr' as const, suspended: false, state: null },
    { platform: 'frr' as const, suspended: false, state: reviewed(30) },
    { platform: 'any' as const, suspended: false, state: reviewed(2) },
  ];
  const linuxOnly = cards.filter((c) => c.platform !== 'frr');

  it('R and R_seen with frr disabled equal R and R_seen computed without the frr cards', () => {
    expect(conceptR(cards, T0, ['linux'])).toEqual(conceptR(linuxOnly, T0));
  });
  it('M with frr disabled equals M computed without the frr cards', () => {
    const base = { conceptId: 'c', labRuns: [], labConcepts: {}, teachback: null };
    const a = conceptMastery({ ...base, cards }, { now: T0, enabledPlatforms: ['linux'] });
    const b = conceptMastery({ ...base, cards: linuxOnly }, { now: T0 });
    expect(a).toEqual(b);
  });
  it('with both enabled the frr cards count', () => {
    const both = conceptR(cards, T0, ['linux', 'frr']);
    expect(both).toEqual(conceptR(cards, T0));
    expect(both.R).not.toEqual(conceptR(linuxOnly, T0).R);
  });
  it('cards for platforms that are not shipped never count when a list is given', () => {
    const ios = [{ platform: 'ios' as const, suspended: false, state: reviewed(1) }];
    expect(conceptR(ios, T0, ['linux', 'frr'])).toEqual({ R: null, Rseen: null });
  });
  it('a concept whose cards are all disabled has no R component', () => {
    expect(conceptR([cards[1]!, cards[2]!], T0, ['linux']).R).toBeNull();
  });
});
