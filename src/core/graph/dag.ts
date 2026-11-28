export interface DagNode { id: string; prerequisites: string[] }
export interface DagResult {
  missing: { id: string; prerequisite: string }[];
  /** Each cycle lists its nodes in order and repeats the first node at the end. */
  cycles: string[][];
}

/** Checks prerequisites for missing IDs and cycles (CNT-02a, CNT-02b). Output order is deterministic. */
export function checkDag(nodes: DagNode[]): DagResult {
  const sorted = [...nodes].sort((a, b) => a.id.localeCompare(b.id));
  const ids = new Set(sorted.map((n) => n.id));
  const edges = new Map(sorted.map((n) => [n.id, [...n.prerequisites].sort()]));
  const missing: DagResult['missing'] = [];
  for (const n of sorted) for (const p of edges.get(n.id)!) if (!ids.has(p)) missing.push({ id: n.id, prerequisite: p });

  const cycles: string[][] = [];
  const state = new Map<string, 0 | 1 | 2>(); // 1 = on stack, 2 = done
  const stack: string[] = [];
  const seen = new Set<string>();
  const visit = (id: string): void => {
    state.set(id, 1);
    stack.push(id);
    for (const p of edges.get(id)!) {
      if (!ids.has(p)) continue;
      const s = state.get(p);
      if (s === 1) {
        const cyc = [...stack.slice(stack.indexOf(p))];
        // Rotate so the cycle starts at its smallest id, which keeps the report stable.
        const min = [...cyc].sort()[0]!;
        const i = cyc.indexOf(min);
        const rot = [...cyc.slice(i), ...cyc.slice(0, i)];
        const key = rot.join('>');
        if (!seen.has(key)) { seen.add(key); cycles.push([...rot, rot[0]!]); }
      } else if (s === undefined) visit(p);
    }
    stack.pop();
    state.set(id, 2);
  };
  for (const n of sorted) if (!state.has(n.id)) visit(n.id);
  return { missing, cycles };
}
