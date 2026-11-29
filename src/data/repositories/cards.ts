import type { NullRouteDb, StoredCard } from '../db.ts';

export function cardsRepo(db: NullRouteDb) {
  return {
    get: (cardId: string) => db.cards.get(cardId),
    put: async (card: StoredCard) => { await db.cards.put(card); },
    all: () => db.cards.toArray(),
    count: () => db.cards.count(),
  };
}
