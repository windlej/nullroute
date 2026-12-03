// The 3D scene. Loaded lazily after the 2D view has rendered (MAP-05). Render on demand, no idle loop.
// Full-bleed behind the windows; the camera fits the graph into the free area (MAP-11).
import {
  BackSide, BufferGeometry, Color, Float32BufferAttribute, GridHelper, Group, InstancedMesh, Line, LineBasicMaterial,
  Matrix4, Mesh, MeshBasicMaterial, OctahedronGeometry, PerspectiveCamera, Scene, Vector3, WebGLRenderer,
} from 'three';
import type { Graph } from '../core/schema/index.ts';
import type { Health } from '../core/scoring/health.ts';
import { buildNodeArt, buildNodeMeshes, NODE_RADIUS, nodeHalf } from './nodes.ts';
import { buildHealthLinks, buildMarks, buildMisconceptionMarks, buildOverlays, colorNodes, linkStyleSummary } from './health.ts';
import { visibleSet, type Rect, type Zoom } from './camera.ts';
import { fitCamera, viewDirection } from './fit.ts';
import { pickAt } from './picking.ts';
import { createLoop } from './loop.ts';
import { buildRings, ringCount } from './rings.ts';

export type { Rect } from './camera.ts';

/** One stepped frame of the arrival ring (MAP-13c): 4 steps per second, the packet rate. */
const PULSE_MS = 250;

export interface HealthInput {
  nodes: Record<string, Health>;
  links: { from: string; to: string; health: Health }[];
  due: Record<string, number>;
  /** Link outage targets as `from>to`. */
  outages: string[];
  /** Concepts whose latest teach-back ticked a misconception (SCR-10b). */
  misconceptions?: string[];
}
export interface SceneHandle {
  setHealth(h: HealthInput): string;
  /** Applies a zoom level and the selection. Returns the visible node IDs. */
  setView(zoom: Zoom, selectedId: string | null): string[];
  /** The part of the canvas no window covers, in CSS pixels; the graph is fitted into it (MAP-11). */
  setFree(r: Rect): void;
  /** Per-node dim fraction (0 lit, up to 0.75) for the highlight on hover or focus (MAP-08). */
  setDim(dim: Record<string, number>): void;
  /** Review packets in flight: each sits `t` (0 to 1) of the way along its link (MAP-09). */
  setPackets(p: { from: string; to: string; t: number }[]): void;
  /** Called with the node under the pointer, or null when it leaves every node. */
  onHover(fn: (id: string | null) => void): void;
  /** Fits the camera to these nodes, or to every visible node when null (MAP-14). */
  fitTo(ids: string[] | null): void;
  /** One ring steps out around each node for one step, on packet arrival (MAP-13c). */
  pulse(ids: string[]): void;
  /** Plain drops the floor shadows (STY-01). */
  setPlain(plain: boolean): void;
  onPick(fn: (id: string) => void): void;
  /** Called after the camera frame changes, so 2D overlays can follow. */
  onLayout(fn: () => void): void;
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
  renderer.setPixelRatio(Math.min(2, globalThis.devicePixelRatio ?? 1));
  const scene = new Scene();
  scene.background = new Color(0xeee8d8);
  const lowest = Math.min(...graph.nodes.map((n) => n.y - nodeHalf(n.node_type)[1]));
  const floorY = lowest - 5;
  const floor = new GridHelper(3000, 150, 0xcfc7b1, 0xcfc7b1);
  floor.position.y = floorY;
  scene.add(floor);
  const meshes = Object.values(buildNodeMeshes(graph.nodes)) as InstancedMesh[];
  for (const m of meshes) scene.add(m);
  const base = new Map(meshes.map((m) => [m, new Float32Array(m.instanceMatrix.array)]));
  const art = new Group();
  scene.add(art);
  const dynamic = new Group();
  scene.add(dynamic);
  const marker = new Group();
  scene.add(marker);
  const packets = new Group();
  scene.add(packets);
  const packetGeo = new OctahedronGeometry(1.6, 0);
  const packetMat = new MeshBasicMaterial({ color: 0x15130f });
  const packetRim = new MeshBasicMaterial({ color: 0xf7f3e8, side: BackSide });
  const at = new Map(graph.nodes.map((n) => [n.id, n]));

  const camera = new PerspectiveCamera(36, 1, 0.5, 4000);
  let size = { w: 1, h: 1 };
  let free: Rect | null = null;
  let plain = false;
  let visible = new Set(graph.nodes.map((n) => n.id));
  let selected: string | null = null;
  let health: HealthInput = { nodes: {}, links: graph.links.map((l) => ({ ...l, health: 'unseen' as Health })), due: {}, outages: [] };
  let pickFn: ((id: string) => void) | null = null;
  let layoutFn: (() => void) | null = null;
  let hoverFn: ((id: string | null) => void) | null = null;
  let dim: Record<string, number> = {};
  let fitIds: Set<string> | null = null;

  const render = () => renderer.render(scene, camera);
  const loop = createLoop((step) => {
    // Aging marks blink and Down marks shake, in two steps. Step 0 is the static frame.
    for (const o of dynamic.children) {
      if (o.userData.kind !== 'marks') continue;
      for (const mk of o.children) {
        const h = mk.userData.health as Health;
        if (h === 'aging') mk.visible = step % 2 === 0;
        if (h === 'down') mk.position.x = (mk.userData.baseX as number) + (step % 2) * 0.5;
      }
    }
    canvas.dataset.frames = String(loop.frames());
    render();
  });

  function frame(): void {
    const shown = graph.nodes.filter((n) => visible.has(n.id));
    const picked = fitIds ? shown.filter((n) => fitIds!.has(n.id)) : [];
    const nodes = picked.length ? picked : shown;
    const r = free ?? { x: 0, y: 0, w: size.w, h: size.h };
    if (r.w < 8 || r.h < 8 || size.w < 8) return;
    const pts = nodes.map((n) => new Vector3(n.x, n.y, n.z));
    const src = nodes.length ? nodes : graph.nodes;
    // Try looking along and across the graph's long axis; keep the view that draws it larger.
    const along = fitCamera(camera, pts, size, r, viewDirection(src, r), NODE_RADIUS * 0.8, 0.9).distance;
    const across = fitCamera(camera, pts, size, r, viewDirection(src, r, true), NODE_RADIUS * 0.8, 0.9).distance;
    if (along <= across) fitCamera(camera, pts, size, r, viewDirection(src, r), NODE_RADIUS * 0.8, 0.9);
    layoutFn?.();
  }

  function redraw(): string {
    dynamic.clear();
    art.clear();
    const links = health.links.flatMap((l) => {
      const a = at.get(l.from), b = at.get(l.to);
      return a && b && visible.has(l.from) && visible.has(l.to)
        ? [{ from: a, to: b, health: l.health, dim: Math.max(dim[l.from] ?? 0, dim[l.to] ?? 0) }] : [];
    });
    const nodes = graph.nodes.filter((n) => visible.has(n.id));
    art.add(buildNodeArt({ nodes, health: health.nodes, dim, floorY, shadows: !plain }));
    dynamic.add(buildHealthLinks(links));
    dynamic.add(buildMarks(nodes, health.nodes, dim));
    dynamic.add(buildMisconceptionMarks(nodes, new Set(health.misconceptions ?? []), health.nodes, dim));
    const mids = health.outages.flatMap((o) => {
      const [f, t] = o.split('>');
      const a = at.get(f!), b = at.get(t!);
      return a && b && visible.has(f!) && visible.has(t!) ? [{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }] : [];
    });
    for (const o of buildOverlays(nodes, health.due, mids)) dynamic.add(o);
    colorNodes(meshes, health.nodes, dim);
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
      const [hx, , hz] = nodeHalf(sel.node_type);
      const s = Math.max(hx, hz) + 1.4;
      const pts = [-s, 0, -s, s, 0, -s, s, 0, s, -s, 0, s, -s, 0, -s];
      const g = new BufferGeometry();
      g.setAttribute('position', new Float32BufferAttribute(pts, 3));
      const sq = new Line(g, new LineBasicMaterial({ color: 0x2a3bff }));
      sq.position.set(sel.x, floorY + 0.05, sel.z);
      marker.add(sq);
      const sq2 = sq.clone();
      sq2.scale.setScalar(1.12);
      marker.add(sq2);
    }
    loop.setAnimated(nodes.some((n) => health.nodes[n.id] === 'aging' || health.nodes[n.id] === 'down'));
    render();
    return linkStyleSummary(links);
  }

  const ndc = (e: MouseEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -(((e.clientY - r.top) / r.height) * 2 - 1) };
  };
  canvas.addEventListener('click', (e) => {
    const id = pickAt(ndc(e), camera, meshes);
    if (id && visible.has(id)) pickFn?.(id);
  });
  // Hover picks at most once per animation frame, and only while the pointer moves.
  let hovered: string | null = null;
  let pending: PointerEvent | null = null;
  canvas.addEventListener('pointermove', (e) => {
    if (pending === null) requestAnimationFrame(() => {
      const ev = pending!;
      pending = null;
      const hit = pickAt(ndc(ev), camera, meshes);
      const id = hit && visible.has(hit) ? hit : null;
      canvas.style.cursor = id ? 'pointer' : '';
      if (id !== hovered) { hovered = id; hoverFn?.(id); }
    });
    pending = e;
  });
  canvas.addEventListener('pointerleave', () => { if (hovered !== null) { hovered = null; hoverFn?.(null); } });

  return {
    setHealth(h) { health = h; return redraw(); },
    setView(zoom, sel) {
      visible = visibleSet(zoom, graph.nodes, graph.links);
      selected = sel;
      frame();
      redraw();
      return [...visible].sort();
    },
    setFree(r) {
      if (free && r.x === free.x && r.y === free.y && r.w === free.w && r.h === free.h) return;
      free = r;
      frame();
      render();
    },
    setPlain(p) { if (p !== plain) { plain = p; redraw(); } },
    setDim(d) { dim = d; redraw(); },
    setPackets(list) {
      packets.clear();
      for (const p of list) {
        const a = at.get(p.from), b = at.get(p.to);
        if (!a || !b || !visible.has(p.from) || !visible.has(p.to)) continue;
        const pos = new Vector3(a.x + (b.x - a.x) * p.t, a.y + (b.y - a.y) * p.t, a.z + (b.z - a.z) * p.t);
        const m = new Mesh(packetGeo, packetMat);
        m.position.copy(pos);
        const rim = new Mesh(packetGeo, packetRim);
        rim.position.copy(pos);
        rim.scale.setScalar(1.35);
        packets.add(m, rim);
      }
      render();
    },
    fitTo(ids) {
      fitIds = ids && ids.length ? new Set(ids) : null;
      frame();
      render();
    },
    pulse(ids) {
      const g = new Group();
      for (const id of ids) {
        const n = at.get(id);
        if (!n || !visible.has(id)) continue;
        const [hx, hy, hz] = nodeHalf(n.node_type);
        const inner = Math.max(hx, hz) + 0.8 + ringCount(health.due[id] ?? 0) * 0.7;
        g.add(buildRings({ x: n.x, y: n.y - hy + 0.6, z: n.z }, 1, inner));
      }
      if (g.children.length === 0) return;
      scene.add(g);
      render();
      setTimeout(() => { scene.remove(g); render(); }, PULSE_MS);
    },
    onHover(fn) { hoverFn = fn; },
    onPick(fn) { pickFn = fn; },
    onLayout(fn) { layoutFn = fn; },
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
    resize(w, h) {
      if (w === size.w && h === size.h) return;
      size = { w, h };
      renderer.setSize(w, h, false);
      frame();
      render();
    },
    dispose() { loop.stop(); renderer.dispose(); },
  };
}
