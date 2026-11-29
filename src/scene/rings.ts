import { BufferGeometry, Float32BufferAttribute, Group, Line, LineBasicMaterial } from 'three';

export const MAX_RINGS = 8;

/** Concentric rings around a node: one per due card up to 8 (visual-identity.md). */
export const ringCount = (due: number): number => Math.max(0, Math.min(MAX_RINGS, Math.floor(due)));
/** The count label past 8, else null. */
export const ringLabel = (due: number): string | null => (due > MAX_RINGS ? String(Math.floor(due)) : null);

export function buildRings(at: { x: number; y: number; z: number }, due: number, inner = 1.6): Group {
  const g = new Group();
  for (let i = 0; i < ringCount(due); i++) {
    const r = inner + i * 0.7;
    const pts: number[] = [];
    for (let k = 0; k <= 32; k++) pts.push(Math.cos((k / 32) * Math.PI * 2) * r, 0, Math.sin((k / 32) * Math.PI * 2) * r);
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pts, 3));
    g.add(new Line(geo, new LineBasicMaterial({ color: 0x15130f })));
  }
  g.position.set(at.x, at.y - 0.6, at.z);
  return g;
}
