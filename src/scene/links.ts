// Static links: one LineSegments for every prerequisite edge (MAP-01).
import { BufferAttribute, BufferGeometry, LineBasicMaterial, LineSegments } from 'three';
import type { Graph } from '../core/schema/index.ts';

export function buildLinkLines(graph: Pick<Graph, 'nodes' | 'links'>): LineSegments {
  const at = new Map(graph.nodes.map((n) => [n.id, n]));
  const pos: number[] = [];
  for (const l of graph.links) {
    const a = at.get(l.from);
    const b = at.get(l.to);
    if (a && b) pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  return new LineSegments(g, new LineBasicMaterial({ color: 0x15130f }));
}
