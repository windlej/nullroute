import { describe, it, expect } from 'vitest';
import { Scene, Fog, MeshBasicMaterial, LineBasicMaterial, LineDashedMaterial } from 'three';
import { HEALTH_STYLE, nodeColor } from '../../src/scene/materials.ts';
import { ringCount, ringLabel, MAX_RINGS } from '../../src/scene/rings.ts';
import { SPARK_STEPS_PER_SECOND, sparkFrame, buildSparks } from '../../src/scene/sparks.ts';
import { linkStyleSummary, buildHealthLinks, MARKS } from '../../src/scene/health.ts';

describe('health style (MAP-01, A11Y-04)', () => {
  it('gives each health state a distinct mark and link style', () => {
    const states = Object.keys(HEALTH_STYLE);
    expect(states.sort()).toEqual(['aging', 'down', 'healthy', 'locked', 'unseen']);
    const marks = Object.values(MARKS);
    expect(new Set(marks).size).toBe(5);
    const styles = Object.values(HEALTH_STYLE).map((s) => s.link);
    expect(new Set(styles).size).toBe(5);
  });
  it('healthy nodes are an outline only: no fill color other than paper', () => {
    expect(nodeColor('healthy')).toBe(0xf7f3e8);
    expect(nodeColor('down')).not.toBe(nodeColor('healthy'));
  });
});

describe('rings (MAP-04a)', () => {
  it('one ring per due card, capped at 8, with a count label past 8', () => {
    expect(MAX_RINGS).toBe(8);
    expect([0, 1, 5, 8, 9, 40].map(ringCount)).toEqual([0, 1, 5, 8, 8, 8]);
    expect(ringLabel(8)).toBeNull();
    expect(ringLabel(9)).toBe('9');
    expect(ringLabel(40)).toBe('40');
  });
});

describe('sparks and motion (A11Y-03)', () => {
  it('steps at no more than three per second, so no effect exceeds three flashes per second', () => {
    expect(SPARK_STEPS_PER_SECOND).toBeLessThanOrEqual(3);
    const frames = Array.from({ length: 1000 }, (_, i) => sparkFrame(i / 1000));
    let changes = 0;
    for (let i = 1; i < frames.length; i++) if (frames[i] !== frames[i - 1]) changes++;
    expect(changes).toBeLessThanOrEqual(3);
  });
  it('builds one spark per outage link midpoint', () => {
    const sparks = buildSparks([{ x: 0, y: 0, z: 0 }, { x: 10, y: 4, z: 2 }]);
    expect(sparks.children).toHaveLength(2);
    expect(sparks.children[1]!.position.toArray()).toEqual([10, 4, 2]);
  });
});

describe('flat scene (STY-03a, STY-03b)', () => {
  it('a built scene has no fog and flat materials only', async () => {
    const { buildNodeMeshes } = await import('../../src/scene/nodes.ts');
    const scene = new Scene();
    for (const m of Object.values(buildNodeMeshes([{ id: 'a', node_type: 'router', x: 0, y: 0, z: 0 }]))) scene.add(m);
    scene.add(buildHealthLinks([{ from: { x: 0, y: 0, z: 0 }, to: { x: 5, y: 0, z: 0 }, health: 'aging' }]));
    expect(scene.fog).toBeNull();
    expect(new Fog(0, 1, 2)).toBeDefined(); // the class exists; the scene just never sets one
    scene.traverse((o) => {
      const mat = (o as { material?: unknown }).material;
      if (!mat) return;
      expect([MeshBasicMaterial, LineBasicMaterial, LineDashedMaterial].some((C) => mat instanceof C)).toBe(true);
    });
  });
  it('scene code has no post-processing and no lights', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const dir = path.resolve(import.meta.dirname, '../../src/scene');
    for (const f of fs.readdirSync(dir)) {
      const src = fs.readFileSync(path.join(dir, f), 'utf8');
      expect(src, f).not.toMatch(/EffectComposer|RenderPass|UnrealBloom|Light\(|new Fog|FogExp2|ShadowMap/);
    }
  });
});

describe('link style summary', () => {
  it('counts links per health state', () => {
    expect(linkStyleSummary([{ health: 'unseen' }, { health: 'unseen' }, { health: 'healthy' }])).toBe('healthy:1,unseen:2');
    expect(linkStyleSummary([])).toBe('');
  });
});
