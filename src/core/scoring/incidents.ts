// Incidents (scoring.md, CL-083): active outages grouped by cause, with roots, a union blast radius, the time the
// incident opened, and the order in which to fix its causes.
import { blastSet, dependents } from './outages.ts';

export interface IncidentOutage { key: string; kind: 'link' | 'node'; target: string; raisedAt: number }
export interface IncidentInputs {
  /** Concept ID to its prerequisite IDs. */
  deps: Record<string, string[]>;
  stage: Record<string, number>;
  /** R_seen per concept, or null when it has no reviewed card. */
  Rseen: Record<string, number | null>;
}
export interface Incident {
  key: string;
  /** Causes with no transitive prerequisite among the incident's other causes, in fix order. */
  roots: string[];
  /** Every cause, in fix order: roots by blast radius, largest first, then the rest by stage, then ID. */
  causes: string[];
  /** Member outage keys. */
  members: string[];
  /** Size of the union of the members' blast sets. */
  blastRadius: number;
  /** Earliest member raise time. */
  openedAt: number;
}

/** A node outage's node, or a link outage's end with the lower R_seen; the prerequisite on a tie or when unknown. */
export function outageCause(o: { kind: 'link' | 'node'; target: string }, inp: IncidentInputs): string {
  if (o.kind === 'node') return o.target;
  const [from, to] = o.target.split('>') as [string, string];
  const rf = inp.Rseen[from] ?? null, rt = inp.Rseen[to] ?? null;
  return rf !== null && rt !== null && rt < rf ? to : from;
}

function ancestors(id: string, deps: Record<string, string[]>): Set<string> {
  const out = new Set<string>();
  const stack = [...(deps[id] ?? [])];
  while (stack.length) {
    const c = stack.pop()!;
    if (out.has(c)) continue;
    out.add(c);
    stack.push(...(deps[c] ?? []));
  }
  return out;
}

export function incidents(active: readonly IncidentOutage[], inp: IncidentInputs): Incident[] {
  const causeOf = active.map((o) => outageCause(o, inp));
  const up = new Map<string, Set<string>>();
  const anc = (c: string) => { let s = up.get(c); if (!s) { s = ancestors(c, inp.deps); up.set(c, s); } return s; };
  const related = (a: string, b: string) => a === b || anc(a).has(b) || anc(b).has(a);

  // Union-find over outages: two share an incident when their causes are equal or one is a prerequisite of the other.
  const parent = active.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i]!)));
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) if (related(causeOf[i]!, causeOf[j]!)) parent[find(i)] = find(j);
  }
  const groups = new Map<number, number[]>();
  active.forEach((_, i) => { const r = find(i); groups.set(r, [...(groups.get(r) ?? []), i]); });

  const rootBlast = (c: string) => dependents(c, inp.deps).size;
  const out: Incident[] = [];
  for (const idx of groups.values()) {
    const causes = [...new Set(idx.map((i) => causeOf[i]!))];
    const roots = causes.filter((c) => !causes.some((o) => o !== c && anc(c).has(o)))
      .sort((a, b) => rootBlast(b) - rootBlast(a) || a.localeCompare(b));
    const rest = causes.filter((c) => !roots.includes(c))
      .sort((a, b) => (inp.stage[a] ?? 0) - (inp.stage[b] ?? 0) || a.localeCompare(b));
    const blast = new Set<string>();
    for (const i of idx) for (const c of blastSet(active[i]!, inp.deps)) blast.add(c);
    out.push({
      key: `incident:${roots.join('+')}`,
      roots,
      causes: [...roots, ...rest],
      members: idx.map((i) => active[i]!.key),
      blastRadius: blast.size,
      openedAt: Math.min(...idx.map((i) => active[i]!.raisedAt)),
    });
  }
  return out.sort((a, b) => b.blastRadius - a.blastRadius || a.key.localeCompare(b.key));
}
