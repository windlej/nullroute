// Prerequisites and dependents of a concept (MAP-08), and the hop-by-hop path from a concept to its dependents
// (MAP-09). Pure functions over prerequisite links, where a link goes from the prerequisite to the dependent.

export interface Link { from: string; to: string }
export interface Related { prerequisites: Set<string>; dependents: Set<string> }

function walk(start: string, next: Map<string, string[]>): Set<string> {
  const out = new Set<string>();
  const stack = [...(next.get(start) ?? [])];
  while (stack.length) {
    const id = stack.pop()!;
    if (out.has(id)) continue;
    out.add(id);
    stack.push(...(next.get(id) ?? []));
  }
  out.delete(start);
  return out;
}

function index(links: Link[]): { down: Map<string, string[]>; up: Map<string, string[]> } {
  const down = new Map<string, string[]>(), up = new Map<string, string[]>();
  for (const l of links) {
    down.set(l.from, [...(down.get(l.from) ?? []), l.to]);
    up.set(l.to, [...(up.get(l.to) ?? []), l.from]);
  }
  return { down, up };
}

/** Transitive prerequisites and transitive dependents (the blast radius) of `id`, excluding `id` itself. */
export function relatedSet(id: string, links: Link[]): Related {
  const { down, up } = index(links);
  return { prerequisites: walk(id, up), dependents: walk(id, down) };
}

export interface Hops {
  /** Shortest hop count from `id` to each transitive dependent. */
  distance: Map<string, number>;
  /** hops[k] holds the links a packet crosses on hop k + 1: from a node at distance k to one at distance k + 1. */
  hops: Link[][];
}

/**
 * Breadth-first hops from one or more sources to their dependents, for packets sent after a review, a completed
 * lab, or a teach-back (MAP-09). Each dependent is reached on its shortest hop from any source; sources are never
 * dependents.
 */
export function dependentHops(source: string | readonly string[], links: Link[]): Hops {
  const sources = typeof source === 'string' ? [source] : [...new Set(source)];
  const distance = new Map<string, number>(sources.map((s) => [s, 0]));
  const hops: Link[][] = [];
  let frontier = sources;
  let d = 0;
  while (frontier.length) {
    const step: Link[] = [];
    const next: string[] = [];
    for (const l of links) {
      if (!frontier.includes(l.from)) continue;
      const seen = distance.get(l.to);
      if (seen === undefined) { distance.set(l.to, d + 1); next.push(l.to); step.push(l); }
      else if (seen === d + 1) step.push(l);
    }
    if (step.length) hops.push(step);
    frontier = next;
    d += 1;
  }
  for (const s of sources) distance.delete(s);
  return { distance, hops };
}
