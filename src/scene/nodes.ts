// One InstancedMesh per node type, shape from the type (MAP-07). Flat materials, no lighting. Nodes read as
// objects (MAP-11): an ink hull for the silhouette, ink edges, a hatch layer for Aging and Locked, a floor shadow.
import {
  BackSide, BoxGeometry, BufferGeometry, Color, CylinderGeometry, EdgesGeometry, Float32BufferAttribute, Group,
  InstancedMesh, LineBasicMaterial, LineDashedMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry,
  Vector3,
} from 'three';
import type { NodeType } from '../core/schema/index.ts';
import type { Health } from '../core/scoring/health.ts';
import { hatchTexture } from './pixels.ts';

export const SHAPES: Record<NodeType, string> = {
  router: 'hex-prism', switch: 'flat-box', host: 'cube', server: 'tall-box', firewall: 'brick-wall',
};

/** Node size relative to the layout grid, so a node reads as an object at the fitted zoom. */
export const NODE_SCALE = 4;
const INK = 0x15130f;
const PAPER = 0xeee8d8;

const SIZES: Record<NodeType, [number, number, number]> = {
  router: [2.8, 1.2, 2.8], switch: [2.4, 0.6, 1.6], host: [1.4, 1.4, 1.4], server: [1.2, 2.4, 1.2], firewall: [2.6, 1.2, 0.8],
};
/** Half extents of a node in world units. */
export const nodeHalf = (t: NodeType): [number, number, number] => SIZES[t].map((v) => (v * NODE_SCALE) / 2) as [number, number, number];
/** Radius of the largest node, used to keep nodes inside the fitted frame. */
export const NODE_RADIUS = Math.max(...Object.values(SIZES).flat()) * NODE_SCALE * 0.6;

export function geometryFor(type: NodeType): BufferGeometry {
  const [w, h, d] = SIZES[type].map((v) => v * NODE_SCALE) as [number, number, number];
  switch (type) {
    case 'router': return new CylinderGeometry(w / 2, w / 2, h, 6);
    default: return new BoxGeometry(w, h, d);
  }
}

export interface PlacedNode { id: string; node_type: NodeType; x: number; y: number; z: number }

const geoCache = new Map<NodeType, BufferGeometry>();
const geo = (t: NodeType) => { let g = geoCache.get(t); if (!g) { g = geometryFor(t); geoCache.set(t, g); } return g; };

export function buildNodeMeshes(nodes: PlacedNode[]): Partial<Record<NodeType, InstancedMesh>> {
  const out: Partial<Record<NodeType, InstancedMesh>> = {};
  for (const type of Object.keys(SHAPES) as NodeType[]) {
    const of = nodes.filter((n) => n.node_type === type);
    if (of.length === 0) continue;
    const mesh = new InstancedMesh(geo(type), new MeshBasicMaterial({ color: 0xffffff }), of.length);
    const m = new Matrix4();
    of.forEach((n, i) => { m.setPosition(n.x, n.y, n.z); mesh.setMatrixAt(i, m); });
    mesh.userData = { shape: SHAPES[type], ids: of.map((n) => n.id) };
    mesh.instanceMatrix.needsUpdate = true;
    out[type] = mesh;
  }
  return out;
}

/** Mixes an ink or fill color toward paper by `t` (0 to 1), for dimming (MAP-08). */
export function dimColor(hex: number, t: number): Color {
  return new Color(hex).lerp(new Color(PAPER), Math.max(0, Math.min(1, t)));
}

export interface NodeArtInput {
  nodes: PlacedNode[];
  health: Record<string, Health>;
  /** 0 is full strength, 1 is fully dimmed. */
  dim: Record<string, number>;
  floorY: number;
  shadows: boolean;
}

/**
 * Silhouette hull (back faces, scaled up, ink), ink edges (solid, dashed for Unseen, dotted for Locked), a hatch
 * layer over Aging and Locked fills, and a stem plus offset floor shadow per node.
 */
export function buildNodeArt(a: NodeArtInput): Group {
  const g = new Group();
  g.userData.kind = 'node-art';
  const m = new Matrix4();
  for (const type of Object.keys(SHAPES) as NodeType[]) {
    const of = a.nodes.filter((n) => n.node_type === type);
    if (of.length === 0) continue;
    const hullable = of.filter((n) => (a.health[n.id] ?? 'unseen') !== 'unseen' && (a.health[n.id] ?? 'unseen') !== 'locked');
    if (hullable.length) {
      const hull = new InstancedMesh(geo(type), new MeshBasicMaterial({ color: 0xffffff, side: BackSide }), hullable.length);
      hullable.forEach((n, i) => {
        m.makeScale(1.12, 1.12, 1.12).setPosition(n.x, n.y, n.z);
        hull.setMatrixAt(i, m);
        hull.setColorAt(i, dimColor(INK, a.dim[n.id] ?? 0));
      });
      hull.userData.kind = 'hull';
      g.add(hull);
    }
    const hatched = of.filter((n) => a.health[n.id] === 'aging' || a.health[n.id] === 'locked');
    if (hatched.length) {
      const mat = new MeshBasicMaterial({ color: 0xffffff, map: hatchTexture(), transparent: true, alphaTest: 0.5, depthWrite: false });
      const hatch = new InstancedMesh(geo(type), mat, hatched.length);
      hatched.forEach((n, i) => {
        m.makeScale(1.004, 1.004, 1.004).setPosition(n.x, n.y, n.z);
        hatch.setMatrixAt(i, m);
        hatch.setColorAt(i, dimColor(INK, a.dim[n.id] ?? 0));
      });
      hatch.userData.kind = 'hatch';
      hatch.renderOrder = 1;
      g.add(hatch);
    }
    // Edges, one LineSegments per line style, vertex colors carry the dim level.
    const edges = new EdgesGeometry(geo(type), 1);
    const src = edges.getAttribute('position');
    const styles: Record<'solid' | 'dashed' | 'dotted', { pos: number[]; col: number[] }> = {
      solid: { pos: [], col: [] }, dashed: { pos: [], col: [] }, dotted: { pos: [], col: [] },
    };
    for (const n of of) {
      const h = a.health[n.id] ?? 'unseen';
      const s = h === 'unseen' ? styles.dashed : h === 'locked' ? styles.dotted : styles.solid;
      const c = dimColor(INK, a.dim[n.id] ?? 0);
      for (let i = 0; i < src.count; i++) {
        s.pos.push(src.getX(i) * 1.01 + n.x, src.getY(i) * 1.01 + n.y, src.getZ(i) * 1.01 + n.z);
        s.col.push(c.r, c.g, c.b);
      }
    }
    for (const [k, s] of Object.entries(styles)) {
      if (!s.pos.length) continue;
      const bg = new BufferGeometry();
      bg.setAttribute('position', new Float32BufferAttribute(s.pos, 3));
      bg.setAttribute('color', new Float32BufferAttribute(s.col, 3));
      const mat = k === 'solid'
        ? new LineBasicMaterial({ vertexColors: true })
        : new LineDashedMaterial({ vertexColors: true, dashSize: k === 'dashed' ? 0.9 : 0.25, gapSize: k === 'dashed' ? 0.6 : 0.45 });
      const ls = new LineSegments(bg, mat);
      if (k !== 'solid') ls.computeLineDistances();
      ls.userData.kind = `edges-${k}`;
      g.add(ls);
    }
  }
  // Stems and hard offset floor shadows: weight without lighting.
  if (a.nodes.length) {
    const pos: number[] = [], col: number[] = [];
    for (const n of a.nodes) {
      const [, hy] = nodeHalf(n.node_type);
      const c = dimColor(INK, a.dim[n.id] ?? 0);
      pos.push(n.x, n.y - hy, n.z, n.x, a.floorY, n.z);
      col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    }
    const sg = new BufferGeometry();
    sg.setAttribute('position', new Float32BufferAttribute(pos, 3));
    sg.setAttribute('color', new Float32BufferAttribute(col, 3));
    const st = new LineSegments(sg, new LineBasicMaterial({ vertexColors: true }));
    st.userData.kind = 'stems';
    g.add(st);
  }
  if (a.shadows) {
    const sh = new Group();
    sh.userData.kind = 'shadows';
    for (const n of a.nodes) {
      const [hx, , hz] = nodeHalf(n.node_type);
      // A hard shadow: the footprint in ink, offset like the 4 px CSS shadow, under a paper base plate.
      const off = Math.max(hx, hz) * 0.25;
      const pw = hx * 1.5, pd = hz * 1.5;
      const shadow = new Mesh(new PlaneGeometry(pw, pd), new MeshBasicMaterial({ color: dimColor(INK, a.dim[n.id] ?? 0) }));
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.copy(new Vector3(n.x + off, a.floorY + 0.02, n.z + off));
      const plate = new Mesh(new PlaneGeometry(pw, pd), new MeshBasicMaterial({ color: dimColor(0xf7f3e8, a.dim[n.id] ?? 0) }));
      plate.rotation.x = -Math.PI / 2;
      plate.position.copy(new Vector3(n.x, a.floorY + 0.04, n.z));
      const rim = new LineSegments(new EdgesGeometry(new PlaneGeometry(pw, pd)), new LineBasicMaterial({ color: dimColor(INK, a.dim[n.id] ?? 0) }));
      rim.rotation.x = -Math.PI / 2;
      rim.position.copy(plate.position).setY(a.floorY + 0.06);
      sh.add(shadow, plate, rim);
    }
    g.add(sh);
  }
  return g;
}
