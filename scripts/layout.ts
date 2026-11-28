// Build-time force-directed layout (MAP-01, CL-041). Deterministic: no randomness, sorted inputs,
// fixed iteration count. Domains are pinned to centers on a ring; stage sets height.

export interface LayoutInput {
  domains: string[];
  nodes: { id: string; domain: string; stage: number }[];
  links: { from: string; to: string }[];
}
export interface LayoutOutput {
  domains: { id: string; x: number; y: number; z: number }[];
  nodes: { id: string; x: number; y: number; z: number }[];
}

const STAGE_HEIGHT = 8;
const ITERATIONS = 250;
const round = (n: number) => Math.round(n * 1000) / 1000;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967296;
}

export function computeLayout(input: LayoutInput): LayoutOutput {
  const domainIds = [...input.domains].sort();
  const nodes = [...input.nodes].sort((a, b) => a.id.localeCompare(b.id));
  const n = Math.max(domainIds.length, 1);
  const ringR = Math.max(40, n * 14);
  // A node may stray from its center by less than half the distance to the nearest other center.
  const gap = n === 1 ? ringR : 2 * ringR * Math.sin(Math.PI / n);
  const cap = gap * 0.45;
  const center = new Map(domainIds.map((id, i) => {
    const a = (2 * Math.PI * i) / n;
    return [id, { x: round(ringR * Math.cos(a)), z: round(ringR * Math.sin(a)) }];
  }));

  const pos = new Map<string, { x: number; z: number }>();
  for (const nd of nodes) {
    const c = center.get(nd.domain) ?? { x: 0, z: 0 };
    const a = hash(nd.id) * 2 * Math.PI;
    const r = (0.2 + 0.6 * hash(nd.id + '#r')) * cap;
    pos.set(nd.id, { x: c.x + r * Math.cos(a), z: c.z + r * Math.sin(a) });
  }
  const k = Math.max(4, cap / Math.sqrt(Math.max(nodes.length / n, 1)));

  for (let it = 0; it < ITERATIONS; it++) {
    const temp = 1 - it / ITERATIONS;
    const disp = new Map(nodes.map((nd) => [nd.id, { x: 0, z: 0 }]));
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i]!, b = nodes[j]!;
        if (a.domain !== b.domain) continue;
        const pa = pos.get(a.id)!, pb = pos.get(b.id)!;
        let dx = pa.x - pb.x, dz = pa.z - pb.z;
        let d = Math.hypot(dx, dz);
        if (d < 0.01) { dx = hash(a.id + b.id) - 0.5; dz = hash(b.id + a.id) - 0.5; d = Math.hypot(dx, dz) || 0.01; }
        const f = (k * k) / d;
        disp.get(a.id)!.x += (dx / d) * f; disp.get(a.id)!.z += (dz / d) * f;
        disp.get(b.id)!.x -= (dx / d) * f; disp.get(b.id)!.z -= (dz / d) * f;
      }
    }
    for (const l of input.links) {
      const pa = pos.get(l.from), pb = pos.get(l.to);
      if (!pa || !pb) continue;
      const dx = pa.x - pb.x, dz = pa.z - pb.z;
      const d = Math.hypot(dx, dz) || 0.01;
      const f = (d * d) / k;
      disp.get(l.from)!.x -= (dx / d) * f; disp.get(l.from)!.z -= (dz / d) * f;
      disp.get(l.to)!.x += (dx / d) * f; disp.get(l.to)!.z += (dz / d) * f;
    }
    for (const nd of nodes) {
      const p = pos.get(nd.id)!, dsp = disp.get(nd.id)!, c = center.get(nd.domain) ?? { x: 0, z: 0 };
      dsp.x += (c.x - p.x) * 0.5; dsp.z += (c.z - p.z) * 0.5; // gravity toward the pinned center
      const len = Math.hypot(dsp.x, dsp.z) || 1;
      const step = Math.min(len, k * temp + 0.01);
      p.x += (dsp.x / len) * step; p.z += (dsp.z / len) * step;
      const ox = p.x - c.x, oz = p.z - c.z, od = Math.hypot(ox, oz);
      if (od > cap) { p.x = c.x + (ox / od) * cap; p.z = c.z + (oz / od) * cap; }
    }
  }

  return {
    domains: domainIds.map((id) => ({ id, x: center.get(id)!.x, y: 0, z: center.get(id)!.z })),
    nodes: nodes.map((nd) => ({ id: nd.id, x: round(pos.get(nd.id)!.x), y: nd.stage * STAGE_HEIGHT, z: round(pos.get(nd.id)!.z) })),
  };
}
