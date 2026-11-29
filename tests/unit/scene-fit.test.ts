// MAP-11: the camera fits the graph into the area the windows leave free (T71).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { PerspectiveCamera, Vector3 } from 'three';
import { fitCamera, viewDirection } from '../../src/scene/fit.ts';
import type { Graph } from '../../src/core/schema/index.ts';

const graph = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../public/graph.json'), 'utf8')) as Graph;
const pts = graph.nodes.map((n) => new Vector3(n.x, n.y, n.z));

function screen(cam: PerspectiveCamera, p: Vector3, w: number, h: number): [number, number] {
  const v = p.clone().project(cam);
  return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h];
}

describe('camera fit (MAP-11)', () => {
  for (const [label, view, free] of [
    ['desktop', { w: 1440, h: 900 }, { x: 600, y: 240, w: 500, h: 640 }],
    ['default e2e viewport', { w: 1280, h: 720 }, { x: 590, y: 220, w: 330, h: 480 }],
    ['phone', { w: 390, h: 844 }, { x: 16, y: 200, w: 358, h: 620 }],
  ] as const) {
    it(`puts every node inside the free area and fills it (${label})`, () => {
      const cam = new PerspectiveCamera(40, view.w / view.h, 0.1, 2000);
      fitCamera(cam, pts, view, free, viewDirection(graph.nodes, free), 3);
      const s = pts.map((p) => screen(cam, p, view.w, view.h));
      for (const [x, y] of s) {
        expect(x).toBeGreaterThanOrEqual(free.x);
        expect(x).toBeLessThanOrEqual(free.x + free.w);
        expect(y).toBeGreaterThanOrEqual(free.y);
        expect(y).toBeLessThanOrEqual(free.y + free.h);
      }
      const xs = s.map((p) => p[0]), ys = s.map((p) => p[1]);
      const spanW = (Math.max(...xs) - Math.min(...xs)) / free.w;
      const spanH = (Math.max(...ys) - Math.min(...ys)) / free.h;
      expect(Math.max(spanW, spanH)).toBeGreaterThanOrEqual(0.5);
    });
  }
  it('fits a single node without collapsing the distance', () => {
    const cam = new PerspectiveCamera(40, 1, 0.1, 2000);
    const r = fitCamera(cam, [new Vector3(1, 2, 3)], { w: 800, h: 800 }, { x: 0, y: 0, w: 800, h: 800 }, new Vector3(1, 1, 1).normalize(), 3);
    expect(r.distance).toBeGreaterThan(5);
    expect(Number.isFinite(r.distance)).toBe(true);
  });
  it('looks along the long axis of the graph when the free area is portrait, across it when landscape', () => {
    const line = [{ x: -30, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 30, y: 0, z: 1 }];
    const portrait = viewDirection(line, { x: 0, y: 0, w: 300, h: 600 });
    const landscape = viewDirection(line, { x: 0, y: 0, w: 600, h: 300 });
    expect(Math.abs(portrait.x)).toBeGreaterThan(Math.abs(portrait.z));
    expect(Math.abs(landscape.z)).toBeGreaterThan(Math.abs(landscape.x));
    expect(portrait.y).toBeGreaterThan(0);
  });
});
