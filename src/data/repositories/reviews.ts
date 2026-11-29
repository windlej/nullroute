import type { NullRouteDb, ReviewRow } from '../db.ts';

export function reviewsRepo(db: NullRouteDb) {
  return {
    add: (row: Omit<ReviewRow, 'id'>) => db.reviews.add(row),
    forCard: (cardId: string) => db.reviews.where('cardId').equals(cardId).sortBy('timestamp'),
    all: () => db.reviews.toArray(),
  };
}
