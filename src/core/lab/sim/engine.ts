// Packet engine: route lookup, ARP, forwarding (LAB-03). Slice drop reasons only; the rest are T65.
import type { NetworkState, NodeState } from '../model.ts';
import { lookupRoute } from './route.ts';
import { linkPeer, resolveArp } from './arp.ts';

export type DropReason =
  | 'no_route' | 'arp_failed' | 'ttl_expired' | 'link_down' | 'forwarding_off' | 'vlan_mismatch'
  | 'filtered_drop' | 'filtered_reject' | 'port_closed' | 'mtu_exceeded';

export type SimEvent =
  | { t: 'command_run'; tick: number; node: string; driver: 'linux' | 'frr'; command: string }
  | { t: 'packet_hop'; from: string; to: string; kind: 'arp' | 'icmp' | 'tcp' | 'udp' | 'dns' }
  | { t: 'packet_drop'; at: string; reason: DropReason }
  | { t: 'state_changed'; node: string; what: string };

export interface DropInfo {
  at: string;
  reason: DropReason;
  direction: 'request' | 'reply';
  /** The address a real host would report as the sender of the ICMP error, when one is sent. */
  reporter?: string;
}
export interface PingResult {
  ok: boolean;
  /** The IP the request left from (the egress interface). */
  src?: string;
  /** TTL of the echo reply on arrival at the origin. */
  ttl?: number;
  drop?: DropInfo;
  events: SimEvent[];
}

const START_TTL = 64;
const MAX_STEPS = 400;

const ownsAddress = (n: NodeState, ip: string) => n.interfaces.some((i) => i.admin === 'up' && i.ip?.addr === ip);

type Delivery = { ok: true; at: string; ttl: number } | { ok: false; drop: Omit<DropInfo, 'direction'> };

function setNeighbor(node: NodeState, ip: string, mac: string | null, dev: string): void {
  const e = node.neighbors.find((n) => n.ip === ip && n.dev === dev);
  if (e) { e.mac = mac; e.state = mac ? 'REACHABLE' : 'FAILED'; }
  else node.neighbors.push({ ip, mac, dev, state: mac ? 'REACHABLE' : 'FAILED' });
}

function hops(events: SimEvent[], path: string[], kind: 'arp' | 'icmp'): void {
  for (let i = 0; i + 1 < path.length; i++) events.push({ t: 'packet_hop', from: path[i]!, to: path[i + 1]!, kind });
}

function deliver(net: NetworkState, start: string, dstIp: string, events: SimEvent[]): Delivery {
  let cur = start;
  let ttl = START_TTL;
  let forwarded = false;
  let ingress: string | undefined;
  const drop = (at: string, reason: DropReason, reporter?: string): Delivery => {
    events.push({ t: 'packet_drop', at, reason });
    return { ok: false, drop: { at, reason, ...(reporter ? { reporter } : {}) } };
  };
  for (let step = 0; step < MAX_STEPS; step++) {
    const node = net.nodes[cur]!;
    if (ownsAddress(node, dstIp)) return { ok: true, at: cur, ttl };
    if (forwarded) {
      if (!node.ipForwarding) return drop(cur, 'forwarding_off');
      ttl -= 1;
      if (ttl <= 0) return drop(cur, 'ttl_expired', node.interfaces.find((i) => i.ip && i.admin === 'up')?.ip?.addr);
    }
    const hit = lookupRoute(node, dstIp);
    if (!hit) return drop(cur, 'no_route', forwarded ? ingress : undefined);
    if (!linkPeer(net, cur, hit.dev)) return drop(cur, 'link_down');
    const cached = node.neighbors.find((n) => n.ip === hit.nextHop && n.dev === hit.dev && n.state === 'REACHABLE');
    const resp = resolveArp(net, cur, hit.dev, hit.nextHop);
    if (!resp) {
      setNeighbor(node, hit.nextHop, null, hit.dev);
      const peer = linkPeer(net, cur, hit.dev)!;
      events.push({ t: 'packet_hop', from: cur, to: peer.node, kind: 'arp' });
      return drop(cur, 'arp_failed', hit.src);
    }
    if (!cached || cached.mac !== resp.mac) {
      hops(events, resp.path, 'arp');
      hops(events, [...resp.path].reverse(), 'arp');
      setNeighbor(node, hit.nextHop, resp.mac, hit.dev);
      const requesterMac = node.interfaces.find((i) => i.name === hit.dev)!.mac;
      setNeighbor(net.nodes[resp.node]!, hit.src, requesterMac, resp.iface);
    }
    hops(events, resp.path, 'icmp');
    cur = resp.node;
    ingress = net.nodes[resp.node]!.interfaces.find((i) => i.name === resp.iface)?.ip?.addr;
    forwarded = true;
  }
  return drop(cur, 'ttl_expired');
}

/** An ICMP echo from `fromId` to `dstIp`. The reply takes its own route lookups (LAB-03). Mutates neighbor tables. */
export function sendPing(net: NetworkState, fromId: string, dstIp: string): PingResult {
  const events: SimEvent[] = [];
  const origin = net.nodes[fromId];
  if (!origin) throw new Error(`unknown node "${fromId}"`);
  net.tick += 1;
  if (ownsAddress(origin, dstIp)) return { ok: true, src: dstIp, ttl: START_TTL, events };
  const out = lookupRoute(origin, dstIp);
  const req = deliver(net, fromId, dstIp, events);
  if (!req.ok) return { ok: false, ...(out ? { src: out.src } : {}), drop: { ...req.drop, direction: 'request' }, events };
  const src = out!.src;
  const rep = deliver(net, req.at, src, events);
  if (!rep.ok) return { ok: false, src, drop: { ...rep.drop, direction: 'reply' }, events };
  return { ok: true, src, ttl: rep.ttl, events };
}
