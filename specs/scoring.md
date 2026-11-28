# Scoring and “where I stand”

All weights and thresholds below are defaults stored in settings.

## Concept mastery

Mastery for a concept is the weighted blend of three components. A component that the concept does not have (for example, no linked lab) is dropped and the remaining weights are renormalized. A component that exists but has not been attempted counts as 0.

```
M = (w_r * R + w_l * L + w_t * T) / (w_r + w_l + w_t)
```

- **R, retrievability:** mean FSRS retrievability across the concept’s active (not suspended) cards, evaluated now. Unreviewed cards count 0. A concept with no cards has no R component. Default weight 0.5.
- **R_seen:** the same mean over active cards that have been reviewed at least once. It is used only for link health and outages, so cards you have not reached yet never raise an outage.
- **L, lab score:** best completed lab among the labs whose `concepts` list includes the concept. Lab score is 1 minus 0.1 per hint used, floored at 0.4, then decayed with a half-life of 120 days (0 disables decay). The floor applies before decay. Default weight 0.3.
- **T, teach-back:** latest rubric fraction minus 0.1 per misconception ticked, floor 0, decayed with a half-life of 90 days. Default weight 0.2.

**Test vectors (use these as unit tests):**

| R | L | T | Weights | Expected M |
| --- | --- | --- | --- | --- |
| 0.9 | 1.0 | 0.5 | 0.5 / 0.3 / 0.2 | 0.85 |
| 0.9 | none | 0.5 | 0.5 / 0.3 / 0.2 | 0.7857 |
| 0.0 | 0.0 | 0.0 | any | 0 |

## Health states

- **Node:** Healthy at M of 0.8 or more. Aging from 0.5 to below 0.8. Down below 0.5. Unseen if no review, lab, or teach-back exists. Locked if any prerequisite is Down or Unseen and the node itself is Unseen.
- **Link (prerequisite A to dependent B):** health H is the lower of the two endpoints’ R_seen. Healthy at 0.85 or more. Aging from 0.70 to below 0.85. Down below 0.70. If either end has no reviewed card, the link is Unseen, so new content never raises an outage. If B is Locked, the link is Locked.
- **Why these numbers work:** FSRS schedules a card when its retrievability falls to your desired retention, 0.9 by default. A link dips below 0.85 only when reviews are overdue, so links degrade when you skip reviews, not while you are on schedule.

## Outages

- **Raise** a link outage when a link goes Down (H below 0.70). **Clear** it when H recovers to 0.80 or more (hysteresis, so it does not flap).
- **Raise** a node outage when a node that was Healthy drops below M 0.5. **Clear** it when M recovers to 0.6 or more.
- **Severity is blast radius:** the count of concepts that transitively depend on the broken one. The Outages panel sorts by blast radius.
- **Fix paths** are offered per outage: review the concept’s due cards, run its lab, or redo its teach-back.

## Teach-back

1. Choose a concept. Write your explanation without notes. A timer is optional.
2. Reveal the author’s rubric. Tick the key points you actually stated. Tick any misconceptions that appear in your text.
3. Score is hits divided by total key points, minus the misconception penalty. The text and ticks are stored.
4. Teach-back re-queues on a fixed ladder of 1, 7, 30, and 90 days. A score below 0.6 resets the ladder.

Rubric items must be observable (“states that…”, “gives an example of…”). That keeps self-scoring honest.

## Calibration

Before answering a card, you may rate confidence from 1 to 5, mapped to predicted probabilities 0.2, 0.4, 0.6, 0.8, 0.95. A review counts as correct when the rating is not Again.

- Show accuracy per confidence level, and the Brier score (mean of squared differences between predicted and actual).
- Flag overconfidence when average predicted minus actual accuracy exceeds 0.10 over at least 20 reviews.

## Dashboard and readiness

- **Dashboard:** mastery per domain, ten weakest concepts, active outages, streak, retention trend from daily snapshots (V1, SCR-08), lab completion, the contribution of each of R, L, and T, and coverage per enabled platform.
- **Blueprint readiness:** for each blueprint item, readiness is the weighted mean mastery of the concepts matching its tags. Show **coverage** (share of matching concepts that are published) and **retention** (mean R) beside it, never merged into one number. Overall readiness is the weight-averaged item readiness. List the five weakest items.
