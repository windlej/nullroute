import type { SrsState } from './fsrs.ts';
import { studyDayEnd, localOffsetMinutes } from './study-day.ts';

export interface QueueCard {
  cardId: string;
  conceptId: string;
  platform: 'any' | 'linux' | 'frr' | 'ios' | 'junos' | 'fortios';
  /** null for a card that has never been reviewed. */
  state: SrsState | null;
}
export interface QueueOptions {
  now: number;
  caps: { reviews: number; newCards: number };
  /** Shipped platforms the user has enabled (PLT-02c). */
  enabledPlatforms: readonly string[];
  rolloverHour?: number;
  utcOffsetMinutes?: number;
  /** When set, only this concept's cards are queued and the run limit does not apply. */
  conceptFilter?: string;
}
export interface Queue {
  reviews: string[];
  newCards: string[];
  /** Reviews then new cards, reordered so no concept runs longer than three. */
  order: string[];
  /** Due reviews before the cap, for platforms that are enabled (PLT-06b). */
  dueCount: number;
}

export const MAX_RUN = 3;

export function buildQueue(cards: QueueCard[], o: QueueOptions): Queue {
  const offset = o.utcOffsetMinutes ?? localOffsetMinutes(o.now);
  const end = studyDayEnd(o.now, o.rolloverHour ?? 4, offset);
  const enabled = new Set(o.enabledPlatforms);
  const eligible = cards.filter((c) =>
    (c.platform === 'any' || enabled.has(c.platform)) && (o.conceptFilter === undefined || c.conceptId === o.conceptFilter));

  const dueAll = eligible.filter((c) => c.state !== null && c.state.state !== 0 && c.state.due < end)
    .sort((a, b) => a.state!.due - b.state!.due || a.cardId.localeCompare(b.cardId));
  const fresh = eligible.filter((c) => c.state === null || c.state.state === 0)
    .sort((a, b) => a.cardId.localeCompare(b.cardId));

  const reviews = dueAll.slice(0, o.caps.reviews);
  const newCards = fresh.slice(0, o.caps.newCards);
  const ordered = o.conceptFilter !== undefined ? [...reviews, ...newCards] : interleave([...reviews, ...newCards]);
  return {
    reviews: reviews.map((c) => c.cardId),
    newCards: newCards.map((c) => c.cardId),
    order: ordered.map((c) => c.cardId),
    dueCount: dueAll.length,
  };
}

/** Greedy: keep the given order, but skip a card that would make a fourth in a row when another concept is available. */
function interleave(cards: QueueCard[]): QueueCard[] {
  const rest = [...cards];
  const out: QueueCard[] = [];
  while (rest.length) {
    const last = out.slice(-MAX_RUN);
    const blocked = last.length === MAX_RUN && last.every((c) => c.conceptId === last[0]!.conceptId) ? last[0]!.conceptId : null;
    let i = blocked === null ? 0 : rest.findIndex((c) => c.conceptId !== blocked);
    if (i < 0) i = 0; // only one concept left; the run is unavoidable
    out.push(rest.splice(i, 1)[0]!);
  }
  return out;
}
