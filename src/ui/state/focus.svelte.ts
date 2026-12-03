// Hover or keyboard focus on a concept, shared by the list and the scene (MAP-08). Everything outside the focused
// concept's prerequisites and dependents dims in 3 steps at 4 steps per second; instantly under reduced motion.
import { relatedSet, type Link } from '../../core/graph/related.ts';
import { reducedMotion } from './motion.svelte.ts';

export const DIM_STEPS = 3;
export const STEP_MS = 250;
export type Relation = 'focus' | 'prereq' | 'dependent' | 'other';

export const focus = $state({
  id: null as string | null,
  relation: {} as Record<string, Relation>,
  /** Per-concept dim level, 0 (lit) to DIM_STEPS (fully dimmed). Moves one step per tick toward its target. */
  level: {} as Record<string, number>,
});

let ids: string[] = [];
let links: Link[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let target: Record<string, number> = {};

/** The concept IDs and links the focus works over. Call when the graph loads. */
export function setFocusGraph(conceptIds: string[], graphLinks: Link[]): void {
  ids = conceptIds;
  links = graphLinks;
  for (const id of ids) focus.level[id] ??= 0;
}

function tick(): void {
  timer = null;
  let moving = false;
  for (const id of ids) {
    const now = focus.level[id] ?? 0, want = target[id] ?? 0;
    if (now === want) continue;
    focus.level[id] = now + Math.sign(want - now);
    if (focus.level[id] !== want) moving = true;
  }
  if (moving) timer = setTimeout(tick, STEP_MS);
}

export function setFocus(id: string | null): void {
  if (id === focus.id) return;
  const rel: Record<string, Relation> = {};
  if (id !== null) {
    const r = relatedSet(id, links);
    for (const c of ids) rel[c] = c === id ? 'focus' : r.prerequisites.has(c) ? 'prereq' : r.dependents.has(c) ? 'dependent' : 'other';
  }
  apply(id, rel);
}

/** The incident shown on the map (MAP-14): its concepts are lit, the rest dim, and the camera fits them. */
export const incidentView = $state({ key: null as string | null, ids: null as string[] | null });

/** Lights a set of concepts and dims the rest, as MAP-08 does for one concept. null clears it. */
export function setFocusSet(key: string | null, set: string[] | null): void {
  incidentView.key = key;
  incidentView.ids = set;
  if (key === null || set === null) { if (focus.id?.startsWith('set:')) apply(null, {}); return; }
  const rel: Record<string, Relation> = {};
  for (const c of ids) rel[c] = set.includes(c) ? 'focus' : 'other';
  apply(`set:${key}`, rel);
}

function apply(id: string | null, rel: Record<string, Relation>): void {
  focus.id = id;
  focus.relation = rel;
  target = Object.fromEntries(ids.map((c) => [c, id !== null && rel[c] === 'other' ? DIM_STEPS : 0]));
  if (timer) { clearTimeout(timer); timer = null; }
  if (reducedMotion()) {
    for (const c of ids) focus.level[c] = target[c] ?? 0;
    return;
  }
  tick();
}

/** Dim fraction for drawing, 0 to 0.75. */
export const dimOf = (id: string): number => ((focus.level[id] ?? 0) / DIM_STEPS) * 0.75;
