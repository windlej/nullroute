/** IDs of stored progress whose content ID is missing from the bundle (DAT-04). Nothing is deleted. */
export function findOrphans(stored: { cardId: string }[], bundleCardIds: ReadonlySet<string>): string[] {
  return stored.filter((c) => !bundleCardIds.has(c.cardId)).map((c) => c.cardId).sort();
}
