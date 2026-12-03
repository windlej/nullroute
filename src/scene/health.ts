// Health to visuals: node fill and marks, link line styles, due rings, outage sparks (MAP-01, A11Y-04).
import {
  BufferGeometry, Float32BufferAttribute, Group, InstancedMesh, LineSegments, Sprite, SpriteMaterial, type Object3D,
} from 'three';
import type { NodeType } from '../core/schema/index.ts';
import { dimColor, nodeHalf } from './nodes.ts';
import { markTexture, triangleTexture } from './pixels.ts';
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

export interface LinkSpec { from: { x: number; y: number; z: number }; to: { x: number; y: number; z: number }; health: Health; dim?: number }

export const linkStyleSummary = (links: { health: Health }[]): string => {
  const n: Record<string, number> = {};
  for (const l of links) n[l.health] = (n[l.health] ?? 0) + 1;
  return Object.keys(n).sort().map((k) => `${k}:${n[k]}`).join(',');
};

/** One LineSegments per health state; a Down link is drawn with a gap in the middle. */
export function buildHealthLinks(links: LinkSpec[]): Group {
  const g = new Group();
  const by: Record<string, number[]> = {};
  for (const l of links) {
    const a = l.from, b = l.to;
    const arr = (by[`${l.health}:${l.dim ?? 0}`] ??= []);
    if (l.health === 'down') {
      const lerp = (t: number) => [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t];
      arr.push(a.x, a.y, a.z, ...lerp(0.4), ...lerp(0.6), b.x, b.y, b.z);
    } else arr.push(a.x, a.y, a.z, b.x, b.y, b.z);
  }
  for (const key of Object.keys(by)) {
    const [h, d] = key.split(':') as [Health, string];
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(by[key]!, 3));
    const mat = linkMaterial(h);
    if (Number(d) > 0) mat.color = dimColor(mat.color.getHex(), Number(d));
    const seg = new LineSegments(geo, mat);
    if (HEALTH_STYLE[h].link !== 'solid') seg.computeLineDistances();
    seg.userData.health = h;
    g.add(seg);
  }
  return g;
}

/** Colors each node instance by health; healthy stays an outline-weight paper fill. Dimmed nodes fade to paper. */
export function colorNodes(meshes: InstancedMesh[], health: Record<string, Health>, dim: Record<string, number> = {}): void {
  for (const m of meshes) {
    const ids = m.userData.ids as string[];
    ids.forEach((id, i) => m.setColorAt(i, dimColor(nodeColor(health[id] ?? 'unseen'), dim[id] ?? 0)));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
}

/** A pixel badge above each node whose shape differs per state (the five states of style-preview.html). */
export function buildMarks(
  nodes: { id: string; node_type?: NodeType; x: number; y: number; z: number }[], health: Record<string, Health>, dim: Record<string, number> = {},
): Group {
  const g = new Group();
  g.userData.kind = 'marks';
  for (const n of nodes) {
    const h = health[n.id] ?? 'unseen';
    const d = dim[n.id] ?? 0;
    const mat = new SpriteMaterial({ map: markTexture(h), transparent: d > 0, opacity: 1 - d * 0.8, depthTest: false });
    const sp = new Sprite(mat);
    const hy = n.node_type ? nodeHalf(n.node_type)[1] : 1;
    const size = 1.6 + markScale(h) * 1.4;
    sp.scale.set(size, size, 1);
    sp.position.set(n.x, n.y + hy + 1.2 + size / 2, n.z);
    sp.userData.mark = MARKS[h];
    sp.userData.health = h;
    sp.userData.baseX = n.x;
    sp.renderOrder = 2;
    g.add(sp);
  }
  return g;
}

/** A hollow triangle above the health mark of each concept whose latest teach-back ticked a misconception (SCR-10b). */
export function buildMisconceptionMarks(
  nodes: { id: string; node_type?: NodeType; x: number; y: number; z: number }[], flagged: ReadonlySet<string>, health: Record<string, Health>, dim: Record<string, number> = {},
): Group {
  const g = new Group();
  g.userData.kind = 'misconceptions';
  for (const n of nodes) {
    if (!flagged.has(n.id)) continue;
    const d = dim[n.id] ?? 0;
    const sp = new Sprite(new SpriteMaterial({ map: triangleTexture(), transparent: true, opacity: 1 - d * 0.8, depthTest: false }));
    const hy = n.node_type ? nodeHalf(n.node_type)[1] : 1;
    const markSize = 1.6 + markScale(health[n.id] ?? 'unseen') * 1.4;
    sp.scale.set(2.2, 2.2, 1);
    sp.position.set(n.x, n.y + hy + 1.2 + markSize + 1.6, n.z);
    sp.userData.mark = 'misconception';
    sp.renderOrder = 2;
    g.add(sp);
  }
  return g;
}

export function buildOverlays(
  nodes: { id: string; node_type?: NodeType; x: number; y: number; z: number }[], due: Record<string, number>, outageMidpoints: { x: number; y: number; z: number }[],
): Object3D[] {
  const rings = new Group();
  for (const n of nodes) {
    const [hx, hy, hz] = n.node_type ? nodeHalf(n.node_type) : [1, 1, 1];
    rings.add(buildRings({ x: n.x, y: n.y - hy + 0.6, z: n.z }, due[n.id] ?? 0, Math.max(hx, hz) + 0.8));
  }
  return [rings, buildSparks(outageMidpoints)];
}
