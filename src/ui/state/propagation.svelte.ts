// Review packets (MAP-09). A stored review sends a packet from the reviewed concept along each link to its
// dependents, hop by hop, 4 steps per hop at 4 steps per second. Each dependent keeps its prior displayed health
// until its packet arrives, in the list and in the scene. Under reduced motion every state changes at once.
import { dependentHops, type Link } from '../../core/graph/related.ts';
import type { Health } from '../../core/scoring/health.ts';
import type { MapRow } from './map.svelte.ts';
import { reducedMotion } from './motion.svelte.ts';

export const STEPS_PER_HOP = 4;
export const STEP_MS = 250;

export interface MapPacket { from: string; to: string; t: number }

export const propagation = $state({
  /** Concept ID to the health shown until its packet arrives. */
  held: {} as Record<string, Health>,
  /** `from>to` to the link health shown until the packet reaches `to`. */
  heldLinks: {} as Record<string, Health>,
  packets: [] as MapPacket[],
  /** Arrival order, one entry per hop: the concepts released on that hop. */
  log: [] as string[][],
});

let timer: ReturnType<typeof setTimeout> | null = null;

function clear(): void {
  if (timer) { clearTimeout(timer); timer = null; }
  propagation.held = {};
  propagation.heldLinks = {};
  propagation.packets = [];
}

/**
 * Starts a propagation from one or more concepts (MAP-09a to MAP-09c), holding the dependents' rows as given.
 * Each dependent is released on its shortest hop from any source. `reload` fetches the new state;
 * held values cover it until each packet arrives.
 */
export async function propagate(concept: string | string[], rows: MapRow[], reload: () => Promise<void>): Promise<void> {
  clear();
  const links: Link[] = rows.flatMap((r) => r.prereqs.map((p) => ({ from: p.id, to: r.id })));
  const { distance, hops } = dependentHops(concept, links);
  propagation.log = [];
  if (reducedMotion() || hops.length === 0) {
    await reload();
    propagation.log = hops.length ? [[...distance.keys()].sort()] : [];
    return;
  }
  const held: Record<string, Health> = {};
  const heldLinks: Record<string, Health> = {};
  for (const r of rows) {
    if (!distance.has(r.id)) continue;
    held[r.id] = r.health;
    for (const p of r.prereqs) heldLinks[`${p.id}>${r.id}`] = p.health;
  }
  propagation.held = held;
  propagation.heldLinks = heldLinks;
  await reload();

  let step = 0;
  const total = hops.length * STEPS_PER_HOP;
  const tick = () => {
    step += 1;
    const hop = Math.ceil(step / STEPS_PER_HOP) - 1;
    const frac = ((step - 1) % STEPS_PER_HOP + 1) / STEPS_PER_HOP;
    if (frac < 1) {
      propagation.packets = hops[hop]!.map((l) => ({ from: l.from, to: l.to, t: frac }));
    } else {
      // Arrival: release every concept at this hop's distance, and the links into it.
      const arrived = [...distance].filter(([, d]) => d === hop + 1).map(([id]) => id).sort();
      const h = { ...propagation.held }, hl = { ...propagation.heldLinks };
      for (const id of arrived) {
        delete h[id];
        for (const k of Object.keys(hl)) if (k.endsWith(`>${id}`)) delete hl[k];
      }
      propagation.held = h;
      propagation.heldLinks = hl;
      propagation.log = [...propagation.log, arrived];
      propagation.packets = [];
    }
    timer = step < total ? setTimeout(tick, STEP_MS) : null;
  };
  tick();
}

/** Rows as displayed: held dependents keep their prior health until their packet arrives. */
export function propagatedRows(rows: MapRow[]): MapRow[] {
  const held = propagation.held, hl = propagation.heldLinks;
  if (Object.keys(held).length === 0 && Object.keys(hl).length === 0) return rows;
  return rows.map((r) => ({
    ...r,
    health: held[r.id] ?? r.health,
    prereqs: r.prereqs.map((p) => ({ ...p, health: hl[`${p.id}>${r.id}`] ?? p.health })),
  }));
}
