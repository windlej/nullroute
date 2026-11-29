import { retrievability, type SrsState } from '../srs/fsrs.ts';

export interface ScoredCard {
  platform: 'any' | 'linux' | 'frr' | 'ios' | 'junos' | 'fortios';
  suspended: boolean;
  /** null for a card that has never been reviewed. */
  state: SrsState | null;
}

export interface ConceptR {
  /** Mean retrievability over active cards, unreviewed counting 0. null when there are no active cards. */
  R: number | null;
  /** Mean over active cards reviewed at least once. null when none are. Used for link health only. */
  Rseen: number | null;
}

const mean = (xs: number[]): number | null => (xs.length === 0 ? null : xs.reduce((a, b) => a + b, 0) / xs.length);

/**
 * Cards are active when not suspended and, when `enabledPlatforms` is given, when their platform is
 * `any` or enabled (PLT-06c).
 */
export function conceptR(cards: ScoredCard[], now: number, enabledPlatforms?: readonly string[]): ConceptR {
  const active = cards.filter((c) => !c.suspended && (enabledPlatforms === undefined || c.platform === 'any' || enabledPlatforms.includes(c.platform)));
  const all = active.map((c) => (c.state ? retrievability(c.state, now) : 0));
  const seen = active.filter((c) => c.state !== null && c.state.lastReview !== null).map((c) => retrievability(c.state!, now));
  return { R: mean(all), Rseen: mean(seen) };
}
