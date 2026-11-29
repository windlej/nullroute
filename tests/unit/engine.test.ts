import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { LabSchema, type Lab } from '../../src/core/schema/index.ts';
import { buildNetwork } from '../../src/core/lab/build.ts';
import type { NetworkState, NodeState, Iface } from '../../src/core/lab/model.ts';
import { lookupRoute } from '../../src/core/lab/sim/route.ts';
import { resolveArp } from '../../src/core/lab/sim/arp.ts';
import { sendPing, type SimEvent } from '../../src/core/lab/sim/engine.ts';

const dead: Lab = LabSchema.parse(parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../fixtures/labs/dead-air.yaml'), 'utf8')));
const healthy = () => buildNetwork(dead, { faults: [] });

// A tiny hand-built topology: a - sw - b, all in 10.0.0.0/24.
function node(id: string, type: NodeState['type'], ifaces: Partial<Iface>[] = [], extra: Partial<NodeState> = {}): NodeState {
  return {
    id, type, os: 'linux', hostname: id, shell: true, ipForwarding: false, routes: [], ports: [], neighbors: [], services: [],
    interfaces: ifaces.map((i, n) => ({ name: 'eth0', ip: null, admin: 'up' as const, mac: `02:00:00:00:${id.length}:${n}`, ...i })),
    ...extra,
  };
}
const ip = (a: string, p = 24) => ({ addr: a, prefix: p });

describe('route lookup (LAB-03)', () => {
  it('uses the longest matching prefix', () => {
    const n = node('h', 'host', [{ name: 'eth0', ip: ip('10.0.1.5') }, { name: 'eth1', ip: ip('10.0.2.5') }], {
      routes: [{ dst: 'default', via: '10.0.1.1' }, { dst: '10.0.2.0/25', via: '10.0.2.1' }],
    });
    expect(lookupRoute(n, '10.0.2.7')).toMatchObject({ dev: 'eth1', nextHop: '10.0.2.1' });
    expect(lookupRoute(n, '10.0.2.200')).toMatchObject({ dev: 'eth1', nextHop: '10.0.2.200' });
    expect(lookupRoute(n, '8.8.8.8')).toMatchObject({ dev: 'eth0', nextHop: '10.0.1.1' });
  });
  it('returns null when nothing matches', () => {
    const n = node('h', 'host', [{ ip: ip('10.0.1.5') }]);
    expect(lookupRoute(n, '10.0.2.7')).toBeNull();
  });
  it('ignores a route whose gateway is not on a connected network', () => {
    const n = node('h', 'host', [{ ip: ip('10.0.1.5') }], { routes: [{ dst: 'default', via: '10.0.9.9' }] });
    expect(lookupRoute(n, '8.8.8.8')).toBeNull();
  });
  it('a down interface has no connected route', () => {
    const n = node('h', 'host', [{ ip: ip('10.0.1.5'), admin: 'down' }]);
    expect(lookupRoute(n, '10.0.1.9')).toBeNull();
  });
});

describe('ARP (LAB-03)', () => {
  it('resolves a neighbor on the same switch and VLAN', () => {
    const net = healthy();
    const r = resolveArp(net, 'ws1', 'eth0', '10.0.1.1');
    expect(r).toMatchObject({ node: 'gw', iface: 'eth0' });
    expect(r!.path).toEqual(['ws1', 'sw1', 'gw']);
  });
  it('finds no responder for an address nobody owns', () => {
    expect(resolveArp(healthy(), 'ws1', 'eth0', '10.0.1.99')).toBeNull();
  });
  it('does not cross a VLAN boundary', () => {
    const net = healthy();
    net.nodes.sw1!.ports.find((p) => p.name === 'swp2')!.vlan = 20;
    expect(resolveArp(net, 'ws1', 'eth0', '10.0.1.1')).toBeNull();
  });
  it('does not answer from a down interface', () => {
    const net = healthy();
    net.nodes.gw!.interfaces[0]!.admin = 'down';
    expect(resolveArp(net, 'ws1', 'eth0', '10.0.1.1')).toBeNull();
  });
});

describe('ping across Dead Air (LAB-03)', () => {
  it('delivers across gw on the healthy topology, and the reply takes its own route lookup', () => {
    const net = healthy();
    const r = sendPing(net, 'ws1', '10.0.2.20');
    expect(r.ok).toBe(true);
    const icmp = r.events.filter((e): e is Extract<SimEvent, { t: 'packet_hop' }> => e.t === 'packet_hop' && e.kind === 'icmp');
    const route = icmp.map((e) => `${e.from}>${e.to}`);
    expect(route).toEqual(['ws1>sw1', 'sw1>gw', 'gw>sw2', 'sw2>fs1', 'fs1>sw2', 'sw2>gw', 'gw>sw1', 'sw1>ws1']);
    expect(r.events.some((e) => e.t === 'packet_hop' && e.kind === 'arp')).toBe(true);
    // The neighbor caches are filled.
    expect(net.nodes.ws1!.neighbors).toContainEqual({ ip: '10.0.1.1', mac: net.nodes.gw!.interfaces[0]!.mac, dev: 'eth0', state: 'REACHABLE' });
  });
  it('the reply uses its own lookup: break the return route and the ping fails at fs1', () => {
    const net = healthy();
    net.nodes.fs1!.routes = [];
    const r = sendPing(net, 'ws1', '10.0.2.20');
    expect(r.ok).toBe(false);
    expect(r.drop).toMatchObject({ at: 'fs1', reason: 'no_route', direction: 'reply' });
  });
  it('pings a directly connected neighbor', () => {
    expect(sendPing(healthy(), 'ws1', '10.0.1.1').ok).toBe(true);
  });
  it('pings an address on the node itself', () => {
    expect(sendPing(healthy(), 'ws1', '10.0.1.50').ok).toBe(true);
  });
});

describe('slice drop reasons (LAB-03)', () => {
  it('no_route: Dead Air default fault, ws1 has no default route', () => {
    const r = sendPing(buildNetwork(dead), 'ws1', '10.0.2.20');
    expect(r.ok).toBe(false);
    expect(r.drop).toMatchObject({ at: 'ws1', reason: 'no_route', direction: 'request' });
    expect(r.events).toContainEqual({ t: 'packet_drop', at: 'ws1', reason: 'no_route' });
  });
  it('no_route at the router: gw interface down removes its connected route', () => {
    const r = sendPing(buildNetwork(dead, { faults: ['gw-iface-shutdown'] }), 'ws1', '10.0.2.20');
    expect(r.drop).toMatchObject({ at: 'gw', reason: 'no_route' });
  });
  it('arp_failed: wrong gateway address nobody owns', () => {
    const r = sendPing(buildNetwork(dead, { faults: ['wrong-gateway'] }), 'ws1', '10.0.2.20');
    expect(r.drop).toMatchObject({ at: 'ws1', reason: 'arp_failed' });
  });
  it('arp_failed leaves a FAILED neighbor entry', () => {
    const net = buildNetwork(dead, { faults: ['wrong-gateway'] });
    sendPing(net, 'ws1', '10.0.2.20');
    expect(net.nodes.ws1!.neighbors).toContainEqual({ ip: '10.0.1.99', mac: null, dev: 'eth0', state: 'FAILED' });
  });
  it('ttl_expired: two routers pointing default at each other', () => {
    const net: NetworkState = {
      nodes: {
        h: node('h', 'host', [{ ip: ip('10.0.0.2') }], { routes: [{ dst: 'default', via: '10.0.0.1' }] }),
        sw: node('sw', 'switch', [], { ports: [{ name: 'p1', vlan: 1 }, { name: 'p2', vlan: 1 }, { name: 'p3', vlan: 1 }] }),
        r1: node('r1', 'router', [{ ip: ip('10.0.0.1') }], { ipForwarding: true, routes: [{ dst: 'default', via: '10.0.0.3' }] }),
        r2: node('r2', 'router', [{ ip: ip('10.0.0.3') }], { ipForwarding: true, routes: [{ dst: 'default', via: '10.0.0.1' }] }),
      },
      links: [
        { a: { node: 'h', port: 'eth0' }, b: { node: 'sw', port: 'p1' } },
        { a: { node: 'r1', port: 'eth0' }, b: { node: 'sw', port: 'p2' } },
        { a: { node: 'r2', port: 'eth0' }, b: { node: 'sw', port: 'p3' } },
      ],
      activeFaults: [], tick: 0,
    };
    const r = sendPing(net, 'h', '192.0.2.1');
    expect(r.ok).toBe(false);
    expect(r.drop?.reason).toBe('ttl_expired');
    expect(['r1', 'r2']).toContain(r.drop?.at);
    expect(r.events.some((e) => e.t === 'packet_drop' && e.reason === 'ttl_expired')).toBe(true);
  });
  it('link_down: an interface with no link', () => {
    const net: NetworkState = {
      nodes: { h: node('h', 'host', [{ ip: ip('10.0.0.2') }], { routes: [{ dst: 'default', via: '10.0.0.1' }] }) },
      links: [], activeFaults: [], tick: 0,
    };
    const r = sendPing(net, 'h', '10.0.0.9');
    expect(r.drop).toMatchObject({ at: 'h', reason: 'link_down' });
  });
  it('forwarding off at gw drops silently', () => {
    const r = sendPing(buildNetwork(dead, { faults: ['gw-forwarding-off'] }), 'ws1', '10.0.2.20');
    expect(r.drop).toMatchObject({ at: 'gw', reason: 'forwarding_off' });
  });
});
