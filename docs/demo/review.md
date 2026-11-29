# Demo: review a card (T10)

Run `npm run dev` (or `npm run build && npm run preview`), then:

1. Open `/#/review`. The heading reads "Review queue". The first card is a recall card.
2. Pick a confidence from 1 to 5 before the answer, or leave it unset.
3. Select "Show answer". The answer appears and four rating buttons show.
4. Select a rating. The next card loads. A predict-the-output card has an optional prediction box; it is not stored.
5. On a troubleshoot card only step one shows. "Show step" reveals its answer, "Next step" shows the next prompt. The rating buttons appear after the last step's answer.
6. In DevTools, Application, IndexedDB, `nullroute`, `reviews`: each row has `timestamp`, `rating`, `responseMs`, and `confidence` (a number or null).

All cards come from `fixtures/`.
