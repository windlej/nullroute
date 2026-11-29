import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { LabSchema, type Lab } from '../../src/core/schema/index.ts';
import { buildNetwork, applyFault } from '../../src/core/lab/build.ts';
import { parseCidr, ipToInt, intToIp, inSubnet, connectedRoutes } from '../../src/core/lab/model.ts';

const dead: Lab = LabSchema.parse(parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../fixtures/labs/dead-air.yaml'), 'utf8')));

describe('IPv4 helpers', () => {
  it('parses CIDR, converts, and tests membership', () => {
    expect(parseCidr('10.0.1.50/24')).toEqual({ addr: '10.0.1.50', prefix: 24 });
    expect(intToIp(ipToInt('10.0.2.20'))).toBe('10.0.2.20');
    expect(inSubnet('10.0.1.77', '10.0.1.0', 24)).toBe(true);
    expect(inSubnet('10.0.2.20', '10.0.1.0', 24)).toBe(false);
    expect(inSubnet('1.2.3.4', '0.0.0.0', 0)).toBe(true);
  });
  it('rejects a bad address', () => {
    expect(() => parseCidr('10.0.1/24')).toThrow(/address/);
    expect(() => parseCidr('10.0.1.50/33')).toThrow(/prefix/);
  });
});

describe('network model builder (LAB-01)', () => {
  it('builds the healthy Dead Air topology', () => {
    const net = buildNetwork(dead, { faults: [] });
    expect(Object.keys(net.nodes).sort()).toEqual(['fs1', 'gw', 'sw1', 'sw2', 'ws1']);
    expect(net.nodes.ws1!.routes).toEqual([{ dst: 'default', via: '10.0.1.1' }]);
    expect(net.nodes.gw!.ipForwarding).toBe(true);
    expect(net.nodes.gw!.hostname).toBe('gw1');
    expect(net.nodes.gw!.routing).toBe('frr');
    expect(net.nodes.sw1!.ports.map((p) => [p.name, p.vlan])).toEqual([['swp1', 1], ['swp2', 1]]);
    expect(net.links).toHaveLength(4);
    expect(net.links.map((l) => `${l.a.node}/${l.a.port}-${l.b.node}/${l.b.port}`).sort()).toEqual([
      'fs1/eth0-sw2/swp2', 'gw/eth0-sw1/swp2', 'gw/eth1-sw2/swp1', 'ws1/eth0-sw1/swp1',
    ]);
  });
  it('gives every interface a unique MAC', () => {
    const net = buildNetwork(dead);
    const macs = Object.values(net.nodes).flatMap((n) => n.interfaces.map((i) => i.mac));
    expect(new Set(macs).size).toBe(macs.length);
    for (const m of macs) expect(m).toMatch(/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/);
  });
  it('derives connected routes from up interfaces only', () => {
    const net = buildNetwork(dead);
    expect(connectedRoutes(net.nodes.gw!).map((r) => r.dst).sort()).toEqual(['10.0.1.0/24', '10.0.2.0/24']);
    net.nodes.gw!.interfaces[1]!.admin = 'down';
    expect(connectedRoutes(net.nodes.gw!).map((r) => r.dst)).toEqual(['10.0.1.0/24']);
  });
  it('rejects a link to a node that does not exist, naming it', () => {
    const bad = structuredClone(dead);
    bad.topology.nodes[0]!.interfaces![0]!.link = 'nowhere/swp9';
    expect(() => buildNetwork(bad)).toThrow(/nowhere/);
  });
});

describe('Dead Air loads with its default fault applied (LAB-01)', () => {
  it('ws1 has no default route and the active fault is recorded', () => {
    const net = buildNetwork(dead, { faults: [dead.default_fault] });
    expect(net.activeFaults).toEqual(['no-default-route']);
    expect(net.nodes.ws1!.routes).toEqual([]);
    expect(net.nodes.gw!.ipForwarding).toBe(true);
  });
  it('loads the default fault when none is given', () => {
    expect(buildNetwork(dead).activeFaults).toEqual(['no-default-route']);
  });
  it('applies each pool fault to its node', () => {
    const wrong = buildNetwork(dead, { faults: ['wrong-gateway'] });
    expect(wrong.nodes.ws1!.routes).toEqual([{ dst: 'default', via: '10.0.1.99' }]);
    const down = buildNetwork(dead, { faults: ['gw-iface-shutdown'] });
    expect(down.nodes.gw!.interfaces.find((i) => i.name === 'eth1')!.admin).toBe('down');
    const fwd = buildNetwork(dead, { faults: ['gw-forwarding-off'] });
    expect(fwd.nodes.gw!.ipForwarding).toBe(false);
  });
  it('the snapshot is a plain serializable value', () => {
    const net = buildNetwork(dead);
    expect(JSON.parse(JSON.stringify(net))).toEqual(net);
  });
  it('applyFault rejects an unknown node or fault', () => {
    const net = buildNetwork(dead);
    expect(() => applyFault(net, dead, 'nope')).toThrow(/fault "nope"/);
    const bad = structuredClone(dead);
    bad.fault_pool[0]!.apply = { node: 'ghost', remove_route: 'default' };
    expect(() => buildNetwork(bad)).toThrow(/ghost/);
  });
});
