export const LINK_RAISE_BELOW = 0.7;
export const LINK_CLEAR_AT = 0.8;
export const NODE_RAISE_BELOW = 0.5;
export const NODE_CLEAR_AT = 0.6;

export interface OutageInputs {
  /** id to its prerequisite ids */
  deps: Record<string, string[]>;
  /** Link H is the lower endpoint R_seen, or null when either end has no reviewed card. */
  links: { from: string; to: string; H: number | null }[];
  /** everHealthy: the node has reached Healthy at some point (scoring.md: "a node that was Healthy"). */
  nodes: { id: string; M: number; everHealthy: boolean }[];
  /**
   * The latest review of each reviewed card, per concept, for the passing-review rule (CL-084). Omitted means no
   * reviews are known, so the rule never blocks a clear.
   */
  latest?: Record<string, LatestReview[]>;
}
export interface LatestReview { cardId: string; at: number; rating: 'again' | 'hard' | 'good' | 'easy' }
/** `raisedAt` is needed for the passing-review rule; without it the rule does not apply. */
export interface ActiveOutage { key: string; kind: 'link' | 'node'; target: string; raisedAt?: number }
export interface RaisedOutage extends ActiveOutage { blastRadius: number }
export interface OutageChanges { raised: RaisedOutage[]; cleared: string[] }

/** Concept IDs that transitively depend on `id`. */
export function dependents(id: string, deps: Record<string, string[]>): Set<string> {
  const rev: Record<string, string[]> = {};
  for (const [c, pre] of Object.entries(deps)) for (const p of pre) (rev[p] ??= []).push(c);
  const out = new Set<string>();
  const stack = [...(rev[id] ?? [])];
  while (stack.length) {
    const c = stack.pop()!;
    if (out.has(c)) continue;
    out.add(c);
    stack.push(...(rev[c] ?? []));
  }
  return out;
}

/**
 * Blast radius (scoring.md): the concepts that transitively depend on the broken one. For a link
 * from A to B, B and everything downstream of B.
 */
export function blastRadius(o: { kind: 'link' | 'node'; target: string }, deps: Record<string, string[]>): number {
  return blastSet(o, deps).size;
}

/** The concepts an outage affects: a node's dependents, or a link's dependent end and its dependents (CL-083). */
export function blastSet(o: { kind: 'link' | 'node'; target: string }, deps: Record<string, string[]>): Set<string> {
  if (o.kind === 'node') return dependents(o.target, deps);
  const to = o.target.split('>')[1]!;
  const out = dependents(to, deps);
  out.add(to);
  return out;
}

/**
 * Passing-review rule (scoring.md, CL-084): right after any review FSRS retrievability is 1, whatever the rating,
 * so an outage clears only if, on each concept in it, every card reviewed since the raise was last rated Hard or
 * better.
 */
function passed(o: ActiveOutage | undefined, latest: OutageInputs['latest']): boolean {
  if (!o || o.raisedAt === undefined || !latest) return true;
  const concepts = o.kind === 'link' ? o.target.split('>') : [o.target];
  return concepts.every((c) => (latest[c] ?? []).every((r) => r.at < o.raisedAt! || r.rating !== 'again'));
}

export function updateOutages(inp: OutageInputs, active: ActiveOutage[]): OutageChanges {
  const isActive = new Set(active.map((a) => a.key));
  const byKey = new Map(active.map((a) => [a.key, a]));
  const raised: RaisedOutage[] = [];
  const cleared: string[] = [];

  for (const l of inp.links) {
    const target = `${l.from}>${l.to}`;
    const key = `link:${target}`;
    if (l.H === null) continue; // unknown: raise nothing, keep what is active
    if (!isActive.has(key) && l.H < LINK_RAISE_BELOW) raised.push({ key, kind: 'link', target, blastRadius: blastRadius({ kind: 'link', target }, inp.deps) });
    else if (isActive.has(key) && l.H >= LINK_CLEAR_AT && passed(byKey.get(key), inp.latest)) cleared.push(key);
  }
  for (const n of inp.nodes) {
    const key = `node:${n.id}`;
    if (!isActive.has(key) && n.everHealthy && n.M < NODE_RAISE_BELOW) raised.push({ key, kind: 'node', target: n.id, blastRadius: blastRadius({ kind: 'node', target: n.id }, inp.deps) });
    else if (isActive.has(key) && n.M >= NODE_CLEAR_AT && passed(byKey.get(key), inp.latest)) cleared.push(key);
  }
  return { raised, cleared };
}

/** Largest blast radius first; ties by key. */
export function rankOutages<T extends { key: string; blastRadius: number }>(outages: T[]): T[] {
  return [...outages].sort((a, b) => b.blastRadius - a.blastRadius || a.key.localeCompare(b.key));
}
