// The 3D scene. Loaded lazily after the 2D view has rendered (MAP-05). Render on demand, no idle loop.
import {
  Box3, BufferGeometry, Color, Float32BufferAttribute, GridHelper, Group, InstancedMesh, Line, LineBasicMaterial,
  Matrix4, PerspectiveCamera, Scene, Vector3, WebGLRenderer,
} from 'three';
import type { Graph } from '../core/schema/index.ts';
import type { Health } from '../core/scoring/health.ts';
import { buildNodeMeshes } from './nodes.ts';
import { buildHealthLinks, buildMarks, buildOverlays, colorNodes, linkStyleSummary } from './health.ts';
import { frameFor, visibleSet, type Zoom } from './camera.ts';
import { pickAt } from './picking.ts';
import { createLoop } from './loop.ts';

export interface HealthInput {
  nodes: Record<string, Health>;
  links: { from: string; to: string; health: Health }[];
  due: Record<string, number>;
  /** Link outage targets as `from>to`. */
  outages: string[];
}
export interface SceneHandle {
  setHealth(h: HealthInput): string;
  /** Applies a zoom level and the selection. Returns the visible node IDs. */
  setView(zoom: Zoom, selectedId: string | null): string[];
  onPick(fn: (id: string) => void): void;
  /** CSS pixel position of each visible node, for the 2D equivalents and tests. */
  screenPositions(): Record<string, [number, number]>;
  /** Reduced-motion source from ui. When false, no frame loop runs and the Aging blink and Down shake stay off. */
  setMotion(allowed: boolean): void;
  frames(): number;
  render(): void;
  resize(w: number, h: number): void;
  dispose(): void;
}

export function mountScene(canvas: HTMLCanvasElement, graph: Graph): SceneHandle {
  const renderer = new WebGLRenderer({ canvas, antialias: false });
  const scene = new Scene();
  scene.background = new Color(0xeee8d8);
  scene.add(new GridHelper(160, 32, 0x15130f, 0xcfc7b1));
  const meshes = Object.values(buildNodeMeshes(graph.nodes)) as InstancedMesh[];
  for (const m of meshes) scene.add(m);
  const base = new Map(meshes.map((m) => [m, new Float32Array(m.instanceMatrix.array)]));
  const dynamic = new Group();
  scene.add(dynamic);
  const marker = new Group();
  scene.add(marker);
  const at = new Map(graph.nodes.map((n) => [n.id, n]));

  const camera = new PerspectiveCamera(45, 1, 0.1, 1000);
  const box = new Box3().setFromPoints(graph.nodes.map((n) => new Vector3(n.x, n.y, n.z)));
  const all = frameFor(graph.nodes);
  void box;
  let size = { w: 1, h: 1 };
  let visible = new Set(graph.nodes.map((n) => n.id));
  let selected: string | null = null;
  let health: HealthInput = { nodes: {}, links: graph.links.map((l) => ({ ...l, health: 'unseen' as Health })), due: {}, outages: [] };
  let pickFn: ((id: string) => void) | null = null;

  const render = () => renderer.render(scene, camera);
  const loop = createLoop((step) => {
    // Aging marks blink and Down marks shake, in two steps. Step 0 is the static frame.
    for (const o of dynamic.children) {
      if (o.userData.kind !== 'marks') continue;
      for (const mk of o.children) {
        const h = mk.userData.health as Health;
        if (h === 'aging') mk.visible = step % 2 === 0;
        if (h === 'down') mk.position.x = (step % 2) * 0.3;
      }
    }
    canvas.dataset.frames = String(loop.frames());
    render();
  });
  const place = (target: [number, number, number], distance: number) => {
    camera.position.set(target[0] + distance * 0.7, target[1] + distance * 0.6, target[2] + distance * 0.7);
    camera.lookAt(target[0], target[1], target[2]);
    camera.updateMatrixWorld();
  };
  place(all.target, all.distance);

  function redraw(): string {
    dynamic.clear();
    const links = health.links.flatMap((l) => {
      const a = at.get(l.from), b = at.get(l.to);
      return a && b && visible.has(l.from) && visible.has(l.to) ? [{ from: a, to: b, health: l.health }] : [];
    });
    const nodes = graph.nodes.filter((n) => visible.has(n.id));
    dynamic.add(buildHealthLinks(links));
    dynamic.add(buildMarks(nodes, health.nodes));
    const mids = health.outages.flatMap((o) => {
      const [f, t] = o.split('>');
      const a = at.get(f!), b = at.get(t!);
      return a && b && visible.has(f!) && visible.has(t!) ? [{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }] : [];
    });
    for (const o of buildOverlays(nodes, health.due, mids)) dynamic.add(o);
    colorNodes(meshes, health.nodes);
    // Hide nodes outside the zoom level by scaling their instance to zero.
    const m = new Matrix4();
    for (const mesh of meshes) {
      const ids = mesh.userData.ids as string[];
      const src = base.get(mesh)!;
      ids.forEach((id, i) => {
        m.fromArray(src, i * 16);
        if (!visible.has(id)) m.scale(new Vector3(0, 0, 0));
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    marker.clear();
    const sel = selected ? at.get(selected) : undefined;
    if (sel && visible.has(sel.id)) {
      const s = 2.4;
      const pts = [-s, 0, -s, s, 0, -s, s, 0, s, -s, 0, s, -s, 0, -s];
      const g = new BufferGeometry();
      g.setAttribute('position', new Float32BufferAttribute(pts, 3));
      const sq = new Line(g, new LineBasicMaterial({ color: 0x2a3bff }));
      sq.position.set(sel.x, sel.y - 1.1, sel.z);
      marker.add(sq);
    }
    loop.setAnimated(nodes.some((n) => health.nodes[n.id] === 'aging' || health.nodes[n.id] === 'down'));
    render();
    return linkStyleSummary(links);
  }

  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    const id = pickAt({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -(((e.clientY - r.top) / r.height) * 2 - 1) }, camera, meshes);
    if (id && visible.has(id)) pickFn?.(id);
  });

  return {
    setHealth(h) { health = h; return redraw(); },
    setView(zoom, sel) {
      visible = visibleSet(zoom, graph.nodes, graph.links);
      selected = sel;
      const f = frameFor(graph.nodes.filter((n) => visible.has(n.id)));
      place(f.target, f.distance);
      redraw();
      return [...visible].sort();
    },
    onPick(fn) { pickFn = fn; },
    screenPositions() {
      const out: Record<string, [number, number]> = {};
      for (const n of graph.nodes) {
        if (!visible.has(n.id)) continue;
        const v = new Vector3(n.x, n.y, n.z).project(camera);
        out[n.id] = [Math.round(((v.x + 1) / 2) * size.w), Math.round(((1 - v.y) / 2) * size.h)];
      }
      return out;
    },
    setMotion(allowed) { loop.setMotion(allowed); },
    frames: () => loop.frames(),
    render,
    resize(w, h) { size = { w, h }; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); render(); },
    dispose() { loop.stop(); renderer.dispose(); },
  };
}
