// Health to visuals: node fill and marks, link line styles, due rings, outage sparks (MAP-01, A11Y-04).
import {
  BufferGeometry, Color, Float32BufferAttribute, Group, InstancedMesh, LineSegments, OctahedronGeometry, Matrix4,
  MeshBasicMaterial, type Object3D,
} from 'three';
import type { Health } from '../core/scoring/health.ts';
import { HEALTH_STYLE, linkMaterial, nodeColor } from './materials.ts';
import { buildRings } from './rings.ts';
import { buildSparks } from './sparks.ts';

/** Distinct shape marker per state, also shown as text in the 2D view. */
export const MARKS: Record<Health, string> = {
  healthy: 'pip', aging: 'half-pip', down: 'x', locked: 'hatch', unseen: 'sparkle',
};

/** Emphasis rises in this order (VOX-07). Healthy is an outline only and still; "outage" is Down plus sparks and rings. */
export const EMPHASIS_ORDER = ['healthy', 'locked', 'unseen', 'aging', 'down', 'outage'] as const;
export const emphasisRank = (h: Health | 'outage'): number => EMPHASIS_ORDER.indexOf(h);
/** Mark size grows with emphasis, so a healthy map looks nearly empty. */
export const markScale = (h: Health): number => 0.5 + 0.3 * emphasisRank(h);

export interface LinkSpec { from: { x: number; y: number; z: number }; to: { x: number; y: number; z: number }; health: Health }

export const linkStyleSummary = (links: { health: Health }[]): string => {
  const n: Record<string, number> = {};
  for (const l of links) n[l.health] = (n[l.health] ?? 0) + 1;
  return Object.keys(n).sort().map((k) => `${k}:${n[k]}`).join(',');
};

/** One LineSegments per health state; a Down link is drawn with a gap in the middle. */
export function buildHealthLinks(links: LinkSpec[]): Group {
  const g = new Group();
  const by: Partial<Record<Health, number[]>> = {};
  for (const l of links) {
    const a = l.from, b = l.to;
    const arr = (by[l.health] ??= []);
    if (l.health === 'down') {
      const lerp = (t: number) => [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t];
      arr.push(a.x, a.y, a.z, ...lerp(0.4), ...lerp(0.6), b.x, b.y, b.z);
    } else arr.push(a.x, a.y, a.z, b.x, b.y, b.z);
  }
  for (const h of Object.keys(by) as Health[]) {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(by[h]!, 3));
    const seg = new LineSegments(geo, linkMaterial(h));
    if (HEALTH_STYLE[h].link !== 'solid') seg.computeLineDistances();
    seg.userData.health = h;
    g.add(seg);
  }
  return g;
}

/** Colors each node instance by health; healthy stays an outline-weight paper fill. */
export function colorNodes(meshes: InstancedMesh[], health: Record<string, Health>): void {
  for (const m of meshes) {
    const ids = m.userData.ids as string[];
    ids.forEach((id, i) => m.setColorAt(i, new Color(nodeColor(health[id] ?? 'unseen'))));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
}

/** A small mark above each node whose shape differs per state. */
export function buildMarks(nodes: { id: string; x: number; y: number; z: number }[], health: Record<string, Health>): Group {
  const g = new Group();
  g.userData.kind = 'marks';
  const geos: Record<Health, BufferGeometry> = {
    healthy: new OctahedronGeometry(0.35, 0), aging: new OctahedronGeometry(0.5, 0),
    down: new OctahedronGeometry(0.7, 0), locked: new OctahedronGeometry(0.45, 1), unseen: new OctahedronGeometry(0.4, 2),
  };
  const mats = new MeshBasicMaterial({ color: 0x15130f });
  for (const n of nodes) {
    const h = health[n.id] ?? 'unseen';
    const mesh = new InstancedMesh(geos[h], mats, 1);
    mesh.setMatrixAt(0, new Matrix4().setPosition(n.x, n.y + 2, n.z));
    mesh.userData.mark = MARKS[h];
    mesh.userData.health = h;
    mesh.scale.setScalar(markScale(h));
    g.add(mesh);
  }
  return g;
}

export function buildOverlays(
  nodes: { id: string; x: number; y: number; z: number }[], due: Record<string, number>, outageMidpoints: { x: number; y: number; z: number }[],
): Object3D[] {
  const rings = new Group();
  for (const n of nodes) rings.add(buildRings(n, due[n.id] ?? 0));
  return [rings, buildSparks(outageMidpoints)];
}
