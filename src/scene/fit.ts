// Camera fit for the full-bleed scene (MAP-11). Kept apart from camera.ts so the main chunk, which uses the zoom
// helpers, never pulls in three.js (MAP-05).
import { Box3, type PerspectiveCamera, Vector3 } from 'three';
import type { Rect } from './camera.ts';

/**
 * Direction from the target to the camera. The graph's long horizontal axis follows the free area's long side:
 * a portrait area looks along the axis (depth reads as height), a landscape area looks across it.
 */
export function viewDirection(nodes: { x: number; z: number }[], free: Rect, flip = false): Vector3 {
  const n = Math.max(1, nodes.length);
  const mx = nodes.reduce((s, p) => s + p.x, 0) / n, mz = nodes.reduce((s, p) => s + p.z, 0) / n;
  let sxx = 0, szz = 0, sxz = 0;
  for (const p of nodes) { const dx = p.x - mx, dz = p.z - mz; sxx += dx * dx; szz += dz * dz; sxz += dx * dz; }
  const angle = 0.5 * Math.atan2(2 * sxz, sxx - szz);
  const portrait = (free.h > free.w) !== flip;
  const a = portrait ? angle : angle + Math.PI / 2;
  let ax = Math.cos(a), az = Math.sin(a);
  if (ax + az < 0) { ax = -ax; az = -az; } // a stable side, so the view does not flip between layouts
  // A slight turn off the axis keeps nodes on one line from hiding each other.
  const turn = 0.32;
  const tx = ax * Math.cos(turn) - az * Math.sin(turn), tz = ax * Math.sin(turn) + az * Math.cos(turn);
  const elev = portrait ? 0.82 : 0.62;
  return new Vector3(tx * Math.cos(elev), Math.sin(elev), tz * Math.cos(elev)).normalize();
}

/**
 * Places the camera so the points (inflated by `radius`) fill `free` inside a `view`-sized canvas, then shifts
 * the projection with a view offset so their center sits at the center of `free`.
 */
export function fitCamera(
  cam: PerspectiveCamera, pts: Vector3[], view: { w: number; h: number }, free: Rect, dir: Vector3, radius = 0, pad = 0.86,
): { target: Vector3; distance: number } {
  const box = new Box3().setFromPoints(pts.length ? pts : [new Vector3()]);
  const target = box.getCenter(new Vector3());
  const probe: Vector3[] = [];
  for (const p of pts.length ? pts : [target]) {
    for (const [dx, dy, dz] of [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const) {
      probe.push(new Vector3(p.x + dx * radius, p.y + dy * radius, p.z + dz * radius));
    }
  }
  cam.aspect = view.w / view.h;
  cam.clearViewOffset();
  const allowX = (free.w / view.w) * pad, allowY = (free.h / view.h) * pad;
  let distance = Math.max(10, box.getSize(new Vector3()).length() * 1.5 + radius * 4);
  let bounds = { minX: 0, maxX: 0, minY: 0, maxY: 0 };
  const measure = () => {
    cam.position.copy(target).addScaledVector(dir, distance);
    cam.lookAt(target);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    bounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
    for (const p of probe) {
      const v = p.clone().project(cam);
      bounds.minX = Math.min(bounds.minX, v.x); bounds.maxX = Math.max(bounds.maxX, v.x);
      bounds.minY = Math.min(bounds.minY, v.y); bounds.maxY = Math.max(bounds.maxY, v.y);
    }
  };
  for (let i = 0; i < 8; i++) {
    measure();
    const k = Math.max((bounds.maxX - bounds.minX) / 2 / allowX, (bounds.maxY - bounds.minY) / 2 / allowY);
    if (!Number.isFinite(k) || k <= 0) break;
    distance = Math.max(radius * 2 + 1, distance * Math.min(4, Math.max(0.25, k)));
  }
  measure();
  const cx = free.x + free.w / 2, cy = free.y + free.h / 2;
  const cxn = (bounds.minX + bounds.maxX) / 2, cyn = (bounds.minY + bounds.maxY) / 2;
  cam.setViewOffset(view.w, view.h, view.w / 2 + (cxn * view.w) / 2 - cx, view.h / 2 - (cyn * view.h) / 2 - cy, view.w, view.h);
  cam.updateProjectionMatrix();
  return { target, distance };
}
