// Review session state (SRS-01, SRS-04, SRS-05). Reads the bundle, builds the queue, stores reviews.
import { loadBundle } from '../../content/loader.ts';
import { openDb, type NullRouteDb, type StoredCard } from '../../data/db.ts';
import { cardsRepo } from '../../data/repositories/cards.ts';
import { reviewsRepo } from '../../data/repositories/reviews.ts';
import { settingsRepo } from '../../data/repositories/settings.ts';
import { buildQueue, type QueueCard } from '../../core/srs/queue.ts';
import { newCardState, reviewCard, type Rating } from '../../core/srs/fsrs.ts';
import { systemClock } from '../../core/srs/clock.ts';
import type { Card } from '../../core/schema/index.ts';

export const review = $state({
  status: 'loading' as 'loading' | 'ready' | 'empty' | 'error',
  order: [] as string[],
  index: 0,
  current: null as Card | null,
  isNew: false,
  /** Recall and predict cards: the answer is showing. */
  revealed: false,
  /** Troubleshoot cards: the step whose prompt is showing, and whether its answer is. */
  stepIndex: 0,
  stepRevealed: false,
  confidence: null as number | null,
  busy: false,
});

/** One entry per stored review, for the map's packet propagation (MAP-09). */
export const reviewEvents = $state({ seq: 0, concept: '' });

let db: NullRouteDb | null = null;
let cards: Record<string, Card> = {};
let stored: Record<string, StoredCard> = {};
let shownAt = 0;

function show(): void {
  const id = review.order[review.index];
  if (id === undefined) { review.current = null; review.status = 'empty'; return; }
  review.current = cards[id] ?? null;
  review.isNew = !(id in stored);
  review.revealed = false;
  review.stepIndex = 0;
  review.stepRevealed = false;
  review.confidence = null;
  shownAt = Date.now();
}

export async function startReview(): Promise<void> {
  review.status = 'loading';
  try {
    const bundle = await loadBundle();
    db = openDb();
    cards = Object.fromEntries(bundle.cards.map((c) => [c.id, c]));
    stored = Object.fromEntries((await cardsRepo(db).all()).map((c) => [c.cardId, c]));
    const s = settingsRepo(db);
    // #/review/<conceptId> limits the queue to one concept (outage fix path, MAP-04c).
    const m = /^#\/review\/(.+)$/.exec(location.hash);
    const queue = buildQueue(
      bundle.cards.map((c): QueueCard => ({ cardId: c.id, conceptId: c.concept, platform: c.platform, state: stored[c.id] ?? null })),
      {
        now: Date.now(),
        caps: { reviews: await s.get('reviewCap', 100), newCards: await s.get('newCap', 10) },
        enabledPlatforms: await s.get<string[]>('enabledPlatforms', ['linux', 'frr']),
        rolloverHour: await s.get('rolloverHour', 4),
        conceptFilter: m ? decodeURIComponent(m[1]!) : undefined,
      },
    );
    review.order = queue.order;
    review.index = 0;
    review.status = queue.order.length ? 'ready' : 'empty';
    if (queue.order.length) show();
  } catch {
    review.status = 'error';
  }
}

export function setConfidence(n: number | null): void {
  review.confidence = n;
}

export function reveal(): void {
  review.revealed = true;
}

export function revealStep(): void {
  review.stepRevealed = true;
}

export function nextStep(): void {
  review.stepIndex += 1;
  review.stepRevealed = false;
}

/** The rating buttons show once the whole answer is visible. */
export function answerComplete(): boolean {
  const c = review.current;
  if (!c) return false;
  if (c.type === 'troubleshoot') return review.stepRevealed && review.stepIndex === (c.steps?.length ?? 0) - 1;
  return review.revealed;
}

export async function rate(rating: Rating): Promise<void> {
  const c = review.current;
  if (!c || !db || review.busy || !answerComplete()) return;
  review.busy = true;
  try {
    const responseMs = Math.max(0, Math.round(Date.now() - shownAt));
    const prev = stored[c.id];
    const { state, reviewedAt } = reviewCard(prev ?? newCardState(systemClock.now()), rating, systemClock);
    const row: StoredCard = { cardId: c.id, ...state, suspended: prev?.suspended ?? false, buriedUntil: prev?.buriedUntil ?? null };
    await cardsRepo(db).put(row);
    await reviewsRepo(db).add({ cardId: c.id, timestamp: reviewedAt, rating, responseMs, confidence: review.confidence });
    stored[c.id] = row;
    reviewEvents.concept = c.concept;
    reviewEvents.seq += 1;
    review.index += 1;
    show();
  } finally {
    review.busy = false;
  }
}
