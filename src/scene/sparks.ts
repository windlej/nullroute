// Four-point spark at the midpoint of a broken link, stepped animation (A11Y-03).
import { BufferGeometry, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments } from 'three';

/** All stepped animation caps at 3 steps per second, so nothing flashes more than three times per second. */
export const SPARK_STEPS_PER_SECOND = 3;

/** The frame (0 or 1) at time t seconds. Changes at most three times per second. */
export const sparkFrame = (t: number): number => Math.floor(t * SPARK_STEPS_PER_SECOND) % 2;

export function buildSparks(midpoints: { x: number; y: number; z: number }[]): Group {
  const g = new Group();
  for (const m of midpoints) {
    const s = 1.4;
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute([-s, 0, 0, s, 0, 0, 0, -s, 0, 0, s, 0], 3));
    const sp = new LineSegments(geo, new LineBasicMaterial({ color: 0xff3b1f }));
    sp.position.set(m.x, m.y, m.z);
    g.add(sp);
  }
  return g;
}
