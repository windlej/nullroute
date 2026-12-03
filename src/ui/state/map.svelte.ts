// Map state: per-concept health, mastery, and due counts, shared by the 2D list and later the 3D scene
// (MAP-01, MAP-02, MAP-04a, A11Y-04).
import { loadBundle, loadGraph } from '../../content/loader.ts';
import { cardsRepo } from '../../data/repositories/cards.ts';
import { settingsRepo } from '../../data/repositories/settings.ts';
import { teachbacksRepo } from '../../data/repositories/teachbacks.ts';
import { getDb, loadSettings, settings } from './settings.svelte.ts';
import { syncOutages, outages } from './outages.svelte.ts';
import { conceptMastery, type LabRunLite } from '../../core/scoring/mastery.ts';
import { computeHealth, type Health } from '../../core/scoring/health.ts';
import { teachbackLadder, type Ladder } from '../../core/scoring/ladder.ts';
import { retrievability } from '../../core/srs/fsrs.ts';
import { studyDayEnd } from '../../core/srs/study-day.ts';
import type { ForecastInput } from '../../core/scoring/forecast.ts';

/** A distinct shape per state, so health is never carried by color alone (A11Y-04). */
export const HEALTH_MARK: Record<Health, string> = {
  healthy: '●', aging: '◐', down: '✕', locked: '▨', unseen: '✦',
};

export interface PrereqLink { id: string; title: string; health: Health; H: number | null }
export interface MapRow {
  id: string;
  title: string;
  domain: string;
  stage: number;
  nodeType: string;
  health: Health;
  M: number;
  /** Mastery components (MAP-12a); null when the concept lacks the component. */
  R: number | null;
  L: number | null;
  T: number | null;
  /** Teach-back ladder and misconception flag (SCR-09, SCR-10b). */
  ladder: Ladder;
  due: number;
  prereqs: PrereqLink[];
}

export const map = $state({
  status: 'loading' as 'loading' | 'ready' | 'error',
  rows: [] as MapRow[],
  selectedId: null as string | null,
});

/** Inputs for the forecast (MAP-10), refreshed with every map load. Kept raw: read through forecastSource(). */
let source: ForecastInput | null = null;
const sourceVersion = $state({ n: 0 });
export function forecastSource(): ForecastInput | null {
  void sourceVersion.n;
  return source;
}

let inflight: Promise<void> | null = null;
let rerun = false;

/** One load at a time: a call during a load asks for another pass, so concurrent callers never double-write outages. */
export function loadMap(now = Date.now()): Promise<void> {
  if (inflight) { rerun = true; return inflight; }
  inflight = (async () => {
    do { rerun = false; await computeMap(now); } while (rerun);
  })().finally(() => { inflight = null; });
  return inflight;
}

async function computeMap(now: number): Promise<void> {
  map.status = map.rows.length ? map.status : 'loading';
  try {
    await loadSettings();
    const [bundle, graph] = await Promise.all([loadBundle(), loadGraph()]);
    const db = getDb();
    const stored = Object.fromEntries((await cardsRepo(db).all()).map((c) => [c.cardId, c]));
    const labRuns = (await db.labRuns.toArray()).map((r): LabRunLite & { conceptsSeen: boolean } => ({ labId: r.labId, hintsUsed: r.hintsUsed, finishedAt: r.finishedAt, conceptsSeen: true }));
    const tbRepo = teachbacksRepo(db);
    const labConcepts = Object.fromEntries(bundle.labs.map((l) => [l.id, l.concepts]));
    const titleOf = Object.fromEntries(bundle.concepts.map((c) => [c.id, c.title]));
    const end = studyDayEnd(now, settings.rolloverHour);
    const enabled = settings.enabledPlatforms;

    const per = await Promise.all(graph.nodes.map(async (node) => {
      const concept = bundle.concepts.find((c) => c.id === node.id)!;
      const cards = bundle.cards
        .filter((c) => c.concept === node.id)
        .map((c) => ({ platform: c.platform, suspended: stored[c.id]?.suspended ?? false, state: stored[c.id] ?? null }));
      const tbs = await tbRepo.forConcept(node.id);
      const tb = tbs[tbs.length - 1];
      const ladder = teachbackLadder(tbs.map((t) => ({ timestamp: t.timestamp, score: t.score, misconceptionHits: t.misconceptionHits.length })), now);
      const m = conceptMastery({
        conceptId: node.id, cards, labRuns, labConcepts,
        teachback: tb ? { score: tb.score, timestamp: tb.timestamp } : null,
        hasRubric: (concept.rubric?.key_points.length ?? 0) > 0,
      }, { now, weights: settings.weights, enabledPlatforms: enabled });
      const reviewedCard = cards.some((c) => c.state !== null && c.state.lastReview !== null);
      const labDone = labRuns.some((r) => r.finishedAt !== null && (labConcepts[r.labId] ?? []).includes(node.id));
      const due = cards.filter((c) => !c.suspended && (c.platform === 'any' || enabled.includes(c.platform))
        && c.state !== null && c.state.state !== 0 && c.state.due < end).length;
      return { node, concept, m, cards, tb, ladder, seen: reviewedCard || labDone || tb !== undefined, due };
    }));

    const health = computeHealth(per.map((p) => ({
      id: p.node.id, prerequisites: p.concept.prerequisites, M: p.m.M, Rseen: p.m.Rseen, seen: p.seen,
    })));
    const linkOf = Object.fromEntries(health.links.map((l) => [`${l.from}>${l.to}`, l]));

    map.rows = per.map((p): MapRow => ({
      id: p.node.id, title: p.concept.title, domain: p.node.domain, stage: p.node.stage, nodeType: p.node.node_type,
      health: health.nodes[p.node.id]!, M: p.m.M, R: p.m.R, L: p.m.L, T: p.m.T, ladder: p.ladder, due: p.due,
      prereqs: p.concept.prerequisites.filter((q) => q in titleOf).map((q) => {
        const l = linkOf[`${q}>${p.node.id}`];
        return { id: q, title: titleOf[q]!, health: l?.health ?? 'unseen', H: l?.H ?? null };
      }),
    })).sort((a, b) => a.domain.localeCompare(b.domain) || a.stage - b.stage || a.id.localeCompare(b.id));

    // Outage raise and clear transitions (MAP-04a). A node counts as "was Healthy" once it has been.
    const sr = settingsRepo(db);
    const ever = await sr.get<Record<string, boolean>>('everHealthy', {});
    let changed = false;
    for (const r of map.rows) if (r.health === 'healthy' && !ever[r.id]) { ever[r.id] = true; changed = true; }
    if (changed) await sr.set('everHealthy', ever);
    await syncOutages(db, {
      deps: Object.fromEntries(per.map((p) => [p.node.id, p.concept.prerequisites])),
      links: health.links.map((l) => ({ from: l.from, to: l.to, H: l.H })),
      nodes: per.map((p) => ({ id: p.node.id, M: p.m.M, everHealthy: !!ever[p.node.id] })),
    }, now, {
      // Incidents and fix estimates (MAP-04b to MAP-04f).
      stage: Object.fromEntries(per.map((p) => [p.node.id, p.node.stage])),
      Rseen: Object.fromEntries(per.map((p) => [p.node.id, p.m.Rseen])),
      estimate: {
        weights: { ...settings.weights },
        concepts: Object.fromEntries(per.map((p) => [p.node.id, {
          L: p.m.L, T: p.m.T,
          cards: p.cards.filter((c) => !c.suspended && (c.platform === 'any' || enabled.includes(c.platform))).map((c) => ({
            R: c.state ? retrievability(c.state, now) : 0,
            seen: c.state !== null && c.state.lastReview !== null,
            due: c.state !== null && c.state.state !== 0 && c.state.due < end,
          })),
        }])),
      },
    });

    source = {
      now, labRuns, labConcepts, weights: { ...settings.weights }, enabledPlatforms: [...enabled],
      active: outages.active.map((o) => ({ key: o.key, kind: o.kind, target: o.target })),
      concepts: per.map((p) => ({
        id: p.node.id, prerequisites: p.concept.prerequisites, cards: p.cards,
        teachback: p.tb ? { score: p.tb.score, timestamp: p.tb.timestamp } : null,
        hasRubric: (p.concept.rubric?.key_points.length ?? 0) > 0, seen: p.seen, everHealthy: !!ever[p.node.id],
      })),
    };
    sourceVersion.n += 1;

    if (map.selectedId === null || !map.rows.some((r) => r.id === map.selectedId)) map.selectedId = map.rows[0]?.id ?? null;
    map.status = 'ready';
  } catch {
    map.status = 'error';
  }
}

export function select(id: string): void {
  map.selectedId = id;
}
