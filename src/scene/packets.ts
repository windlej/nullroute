// Packet events to hops, trace rows, a lab layout, and stepped playback (T29, LAB-07, LAB-08). No three.js here, so the
// 2D views can import it without loading the scene chunk (MAP-05).
import type { DropReason, NetworkState, SimEvent } from '../core/lab/runtime.ts';

/** Playback steps per second. Equal to SPARK_STEPS_PER_SECOND; nothing flashes more than three times per second (A11Y-03). */
export const STEPS_PER_SECOND = 3;

export type HopKind = 'arp' | 'icmp' | 'tcp' | 'udp' | 'dns';
export interface Hop { from: string; to: string; kind: HopKind }

export type TraceRow =
  | { kind: 'hop'; from: string; to: string; proto: HopKind }
  | { kind: 'drop'; at: string; reason: DropReason };

export function hopsOf(events: SimEvent[]): Hop[] {
  return events.flatMap((e) => (e.t === 'packet_hop' ? [{ from: e.from, to: e.to, kind: e.kind }] : []));
}

export function traceRows(events: SimEvent[]): TraceRow[] {
  return events.flatMap((e): TraceRow[] => {
    if (e.t === 'packet_hop') return [{ kind: 'hop', from: e.from, to: e.to, proto: e.kind }];
    if (e.t === 'packet_drop') return [{ kind: 'drop', at: e.at, reason: e.reason }];
    return [];
  });
}

export interface LayoutNode { id: string; type: string; x: number; y: number; z: number }
export interface LabLayout { nodes: LayoutNode[]; links: { a: string; b: string }[] }

const SPACING_X = 18;
const SPACING_Z = 14;

/** Layers by distance from the first node, left to right; nodes in one layer spread along z. Deterministic. */
export function layoutLab(net: NetworkState): LabLayout {
  const ids = Object.keys(net.nodes);
  const adj = new Map<string, string[]>(ids.map((id) => [id, []]));
  for (const l of net.links) {
    adj.get(l.a.node)?.push(l.b.node);
    adj.get(l.b.node)?.push(l.a.node);
  }
  const layer = new Map<string, number>();
  let next = 0;
  for (const start of ids) {
    if (layer.has(start)) continue;
    layer.set(start, next);
    const queue = [start];
    while (queue.length) {
      const cur = queue.shift()!;
      for (const n of adj.get(cur) ?? []) {
        if (!layer.has(n)) { layer.set(n, layer.get(cur)! + 1); queue.push(n); }
      }
    }
    next = Math.max(...layer.values()) + 1;
  }
  const byLayer = new Map<number, string[]>();
  for (const id of ids) byLayer.set(layer.get(id)!, [...(byLayer.get(layer.get(id)!) ?? []), id]);
  const nodes: LayoutNode[] = ids.map((id) => {
    const peers = byLayer.get(layer.get(id)!)!;
    return { id, type: net.nodes[id]!.type, x: layer.get(id)! * SPACING_X, y: 0, z: (peers.indexOf(id) - (peers.length - 1) / 2) * SPACING_Z };
  });
  return { nodes, links: net.links.map((l) => ({ a: l.a.node, b: l.b.node })) };
}

/**
 * Calls `onStep` for each hop at `STEPS_PER_SECOND`, the first at once, then `onDone`. Returns a cancel function.
 * An empty list finishes at once.
 */
export function playHops(hops: Hop[], onStep: (hop: Hop, index: number) => void, onDone: () => void): () => void {
  if (hops.length === 0) { onDone(); return () => undefined; }
  let i = 0;
  onStep(hops[0]!, 0);
  const timer = setInterval(() => {
    i += 1;
    if (i >= hops.length) { clearInterval(timer); onDone(); return; }
    onStep(hops[i]!, i);
  }, Math.ceil(1000 / STEPS_PER_SECOND));
  return () => clearInterval(timer);
}
