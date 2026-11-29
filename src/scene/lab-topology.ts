// 3D lab topology (T29, LAB-08). Flat shapes per node type, one line per link, a marker for the packet on its hop.
// Renders on demand: once at mount, once per step, once on resize. No idle loop (MAP-05, A11Y-02).
import {
  BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, GridHelper, Line, LineBasicMaterial, LineSegments, Mesh,
  MeshBasicMaterial, OctahedronGeometry, PerspectiveCamera, Scene, Vector3, WebGLRenderer,
} from 'three';
import type { LabLayout } from './packets.ts';
import type { Hop } from './packets.ts';

export interface LabSceneHandle {
  /** The packet's current hop, or null for none. Renders once. */
  setHop(hop: Hop | null): void;
  /** Marks the node where a packet was dropped, or clears it. */
  setDrop(nodeId: string | null): void;
  resize(w: number, h: number): void;
  /** Hops shown since mount, for tests. */
  steps(): number;
  dispose(): void;
}

const INK = 0x15130f;
const PAPER = 0xf7f3e8;
const SIGNAL = 0xffb800;
const ALERT = 0xff3b1f;

function shape(type: string) {
  if (type === 'router') return new OctahedronGeometry(3.4);
  if (type === 'switch') return new BoxGeometry(6, 1.6, 6);
  return new BoxGeometry(4, 4, 4);
}

export function mountLabTopology(canvas: HTMLCanvasElement, layout: LabLayout): LabSceneHandle {
  const renderer = new WebGLRenderer({ canvas, antialias: false });
  const scene = new Scene();
  scene.background = new Color(0xeee8d8);
  scene.add(new GridHelper(160, 32, INK, 0xcfc7b1));
  const at = new Map(layout.nodes.map((n) => [n.id, new Vector3(n.x, n.y, n.z)]));

  for (const n of layout.nodes) {
    const m = new Mesh(shape(n.type), new MeshBasicMaterial({ color: PAPER }));
    m.position.copy(at.get(n.id)!);
    scene.add(m);
    // Ink outline per node so the shape reads without fill color.
    const edges = new Mesh(shape(n.type), new MeshBasicMaterial({ color: INK, wireframe: true }));
    edges.position.copy(m.position);
    scene.add(edges);
  }

  const linkPos: number[] = [];
  for (const l of layout.links) {
    const a = at.get(l.a); const b = at.get(l.b);
    if (a && b) linkPos.push(a.x, a.y, a.z, b.x, b.y, b.z);
  }
  const linkGeo = new BufferGeometry();
  linkGeo.setAttribute('position', new Float32BufferAttribute(linkPos, 3));
  scene.add(new LineSegments(linkGeo, new LineBasicMaterial({ color: INK })));

  const marker = new Mesh(new BoxGeometry(2, 2, 2), new MeshBasicMaterial({ color: SIGNAL }));
  marker.visible = false;
  scene.add(marker);
  const hopLine = new Line(new BufferGeometry(), new LineBasicMaterial({ color: ALERT }));
  hopLine.visible = false;
  scene.add(hopLine);
  const dropMark = new Mesh(new OctahedronGeometry(2.2), new MeshBasicMaterial({ color: ALERT }));
  dropMark.visible = false;
  scene.add(dropMark);

  const camera = new PerspectiveCamera(45, 1, 0.1, 1000);
  const pts = layout.nodes.map((n) => at.get(n.id)!);
  const lo = new Vector3(Math.min(...pts.map((p) => p.x)), 0, Math.min(...pts.map((p) => p.z)));
  const hi = new Vector3(Math.max(...pts.map((p) => p.x)), 0, Math.max(...pts.map((p) => p.z)));
  const centre = lo.clone().add(hi).multiplyScalar(0.5);
  const span = Math.max(hi.x - lo.x, hi.z - lo.z, 20);
  camera.position.set(centre.x, span * 0.9, centre.z + span * 0.9);
  camera.lookAt(centre);
  camera.updateMatrixWorld();

  let steps = 0;
  const render = () => renderer.render(scene, camera);
  canvas.dataset.nodes = String(layout.nodes.length);
  canvas.dataset.hop = '';
  canvas.dataset.hopSteps = '0';
  render();

  return {
    setHop(hop) {
      const a = hop ? at.get(hop.from) : undefined;
      const b = hop ? at.get(hop.to) : undefined;
      if (hop && a && b) {
        steps += 1;
        marker.position.copy(a).lerp(b, 0.5);
        marker.visible = true;
        hopLine.geometry.setAttribute('position', new Float32BufferAttribute([a.x, a.y + 0.1, a.z, b.x, b.y + 0.1, b.z], 3));
        hopLine.visible = true;
        canvas.dataset.hop = `${hop.from}>${hop.to}`;
        canvas.dataset.hopSteps = String(steps);
      } else {
        marker.visible = false;
        hopLine.visible = false;
        canvas.dataset.hop = '';
      }
      render();
    },
    setDrop(id) {
      const p = id ? at.get(id) : undefined;
      dropMark.visible = p !== undefined;
      if (p) dropMark.position.set(p.x, p.y + 5, p.z);
      canvas.dataset.drop = id ?? '';
      render();
    },
    resize(w, h) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      render();
    },
    steps: () => steps,
    dispose() { renderer.dispose(); },
  };
}
