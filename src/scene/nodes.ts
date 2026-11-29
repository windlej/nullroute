// One InstancedMesh per node type, shape from the type (MAP-07). Flat materials, no lighting.
import {
  BoxGeometry, CylinderGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, type BufferGeometry,
} from 'three';
import type { NodeType } from '../core/schema/index.ts';

export const SHAPES: Record<NodeType, string> = {
  router: 'hex-prism', switch: 'flat-box', host: 'cube', server: 'tall-box', firewall: 'brick-wall',
};

function geometryFor(type: NodeType): BufferGeometry {
  switch (type) {
    case 'router': return new CylinderGeometry(1.4, 1.4, 1.2, 6);
    case 'switch': return new BoxGeometry(2.4, 0.6, 1.6);
    case 'host': return new BoxGeometry(1.4, 1.4, 1.4);
    case 'server': return new BoxGeometry(1.2, 2.4, 1.2);
    case 'firewall': return new BoxGeometry(2.6, 1.2, 0.8);
  }
}

export interface PlacedNode { id: string; node_type: NodeType; x: number; y: number; z: number }

export function buildNodeMeshes(nodes: PlacedNode[]): Partial<Record<NodeType, InstancedMesh>> {
  const out: Partial<Record<NodeType, InstancedMesh>> = {};
  for (const type of Object.keys(SHAPES) as NodeType[]) {
    const of = nodes.filter((n) => n.node_type === type);
    if (of.length === 0) continue;
    const mesh = new InstancedMesh(geometryFor(type), new MeshBasicMaterial({ color: 0xffffff }), of.length);
    const m = new Matrix4();
    of.forEach((n, i) => { m.setPosition(n.x, n.y, n.z); mesh.setMatrixAt(i, m); });
    mesh.userData = { shape: SHAPES[type], ids: of.map((n) => n.id) };
    mesh.instanceMatrix.needsUpdate = true;
    out[type] = mesh;
  }
  return out;
}
