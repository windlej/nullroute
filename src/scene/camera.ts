// Zoom levels and camera framing (MAP-03, MAP-11). The camera moves only on user input or a layout change.
export type Zoom = { level: 'all' } | { level: 'domain'; domain: string } | { level: 'concept'; concept: string };
interface P { id: string; domain: string; x: number; y: number; z: number }
export interface Rect { x: number; y: number; w: number; h: number }

export function visibleSet(zoom: Zoom, nodes: P[], links: { from: string; to: string }[]): Set<string> {
  if (zoom.level === 'all') return new Set(nodes.map((n) => n.id));
  if (zoom.level === 'domain') return new Set(nodes.filter((n) => n.domain === zoom.domain).map((n) => n.id));
  const out = new Set<string>([zoom.concept]);
  for (const l of links) {
    if (l.from === zoom.concept) out.add(l.to);
    if (l.to === zoom.concept) out.add(l.from);
  }
  return out;
}

export function frameFor(nodes: { x: number; y: number; z: number }[]): { target: [number, number, number]; distance: number } {
  if (nodes.length === 0) return { target: [0, 0, 0], distance: 60 };
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const n of nodes) {
    const v = [n.x, n.y, n.z];
    for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i]!, v[i]!); max[i] = Math.max(max[i]!, v[i]!); }
  }
  const target = [0, 1, 2].map((i) => (min[i]! + max[i]!) / 2) as [number, number, number];
  const spread = Math.hypot(max[0]! - min[0]!, max[1]! - min[1]!, max[2]! - min[2]!);
  return { target, distance: Math.max(30, spread * 1.4) };
}
