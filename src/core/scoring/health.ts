export type Health = 'healthy' | 'aging' | 'down' | 'unseen' | 'locked';

export const NODE_HEALTHY = 0.8;
export const NODE_DOWN = 0.5;
export const LINK_HEALTHY = 0.85;
export const LINK_DOWN = 0.7;

/** Node health from mastery. Unseen when no review, lab, or teach-back exists. */
export function nodeBaseHealth(M: number, seen: boolean): Health {
  if (!seen) return 'unseen';
  if (M >= NODE_HEALTHY) return 'healthy';
  if (M >= NODE_DOWN) return 'aging';
  return 'down';
}

/** Link health from the two endpoints' R_seen. Unseen when either end has no reviewed card. */
export function linkBaseHealth(a: number | null, b: number | null): Health {
  if (a === null || b === null) return 'unseen';
  return linkHealthFromH(Math.min(a, b));
}

export function linkHealthFromH(H: number): Health {
  if (H >= LINK_HEALTHY) return 'healthy';
  if (H >= LINK_DOWN) return 'aging';
  return 'down';
}

export interface HealthNode { id: string; prerequisites: string[]; M: number; Rseen: number | null; seen: boolean }
export interface LinkState { from: string; to: string; health: Health; H: number | null }
export interface GraphHealth { nodes: Record<string, Health>; links: LinkState[] }

export function computeHealth(nodes: HealthNode[]): GraphHealth {
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const base: Record<string, Health> = Object.fromEntries(nodes.map((n) => [n.id, nodeBaseHealth(n.M, n.seen)]));
  const out: Record<string, Health> = { ...base };
  for (const n of nodes) {
    if (base[n.id] !== 'unseen') continue;
    const blocked = n.prerequisites.some((p) => p in base && (base[p] === 'down' || base[p] === 'unseen'));
    if (blocked) out[n.id] = 'locked';
  }
  const links: LinkState[] = [];
  for (const n of nodes) {
    for (const p of [...n.prerequisites].sort()) {
      const pre = byId[p];
      if (!pre) continue;
      const H = pre.Rseen === null || n.Rseen === null ? null : Math.min(pre.Rseen, n.Rseen);
      links.push({ from: p, to: n.id, health: out[n.id] === 'locked' ? 'locked' : linkBaseHealth(pre.Rseen, n.Rseen), H });
    }
  }
  return { nodes: out, links };
}
