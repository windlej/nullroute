import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { buildNodeMeshes, SHAPES } from '../../src/scene/nodes.ts';
import { buildLinkLines } from '../../src/scene/links.ts';
import type { Bundle, Graph } from '../../src/core/schema/index.ts';

const root = path.resolve(import.meta.dirname, '../..');
const bundle = JSON.parse(fs.readFileSync(path.join(root, 'public/content.json'), 'utf8')) as Bundle;
const graph = JSON.parse(fs.readFileSync(path.join(root, 'public/graph.json'), 'utf8')) as Graph;

describe('scene node shapes (MAP-07, MAP-01)', () => {
  it('has one mesh shape per node type', () => {
    expect(Object.keys(SHAPES).sort()).toEqual(['firewall', 'host', 'router', 'server', 'switch']);
    expect(new Set(Object.values(SHAPES)).size).toBe(5);
  });
  it("each fixture domain's nodes use the mesh shape for its default_node_type", () => {
    const meshes = buildNodeMeshes(graph.nodes);
    for (const d of bundle.domains) {
      const nodes = graph.nodes.filter((n) => n.domain === d.id);
      expect(nodes.length).toBeGreaterThan(0);
      const mesh = meshes[d.default_node_type]!;
      expect(mesh, d.id).toBeDefined();
      expect(mesh.userData.shape).toBe(SHAPES[d.default_node_type]);
      for (const n of nodes) expect(mesh.userData.ids).toContain(n.id);
    }
  });
  it('places each instance at the graph position', () => {
    const meshes = buildNodeMeshes(graph.nodes);
    for (const n of graph.nodes) {
      const mesh = meshes[n.node_type]!;
      const i = (mesh.userData.ids as string[]).indexOf(n.id);
      const m = mesh.instanceMatrix.array;
      expect([m[i * 16 + 12], m[i * 16 + 13], m[i * 16 + 14]]).toEqual([n.x, n.y, n.z].map((v) => Math.fround(v)));
    }
  });
  it('uses flat materials only', () => {
    const meshes = buildNodeMeshes(graph.nodes);
    for (const m of Object.values(meshes)) expect((m.material as { type: string }).type).toBe('MeshBasicMaterial');
  });
  it('draws one line segment pair per link, from the prerequisite to the dependent', () => {
    const lines = buildLinkLines(graph);
    const pos = lines.geometry.getAttribute('position');
    expect(pos.count).toBe(graph.links.length * 2);
    const a = graph.nodes.find((n) => n.id === graph.links[0]!.from)!;
    expect([pos.getX(0), pos.getY(0), pos.getZ(0)]).toEqual([a.x, a.y, a.z].map((v) => Math.fround(v)));
  });
});
