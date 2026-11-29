// Builds a NetworkState from a lab definition: the healthy topology, then the active faults (LAB-01).
import type { Lab } from '../schema/index.ts';
import { parseCidr, type Link, type NetworkState, type NodeState } from './model.ts';

export interface BuildOptions { faults?: string[] }

function mac(nodeIndex: number, ifaceIndex: number): string {
  const h = (n: number) => n.toString(16).padStart(2, '0');
  return `02:00:00:00:${h(nodeIndex + 1)}:${h(ifaceIndex + 1)}`;
}

function healthy(lab: Lab): NetworkState {
  const nodes: Record<string, NodeState> = {};
  const links: Link[] = [];
  lab.topology.nodes.forEach((n, ni) => {
    nodes[n.id] = {
      id: n.id, type: n.type, os: n.os, routing: n.routing, hostname: n.hostname ?? n.id,
      shell: n.shell ?? false, ipForwarding: n.ip_forwarding ?? false,
      interfaces: (n.interfaces ?? []).map((i, ii) => ({
        name: i.name, ip: i.ip ? parseCidr(i.ip) : null, admin: i.admin ?? 'up', mac: mac(ni, ii),
      })),
      routes: (n.routes ?? []).map((r) => ({ dst: r.dst, ...(r.via ? { via: r.via } : {}), ...(r.dev ? { dev: r.dev } : {}) })),
      ports: (n.ports ?? []).map((p) => ({ name: p.name, vlan: p.vlan ?? 1 })),
      neighbors: [],
      services: (n.services ?? []).map((s) => ({ port: s.port, proto: s.proto, state: s.state })),
    };
  });
  for (const n of lab.topology.nodes) {
    for (const i of n.interfaces ?? []) {
      if (!i.link) continue;
      const [peer, port] = i.link.split('/');
      if (!peer || !port || !nodes[peer]) throw new Error(`lab ${lab.id}: ${n.id}/${i.name} links to unknown node "${peer ?? i.link}"`);
      links.push({ a: { node: n.id, port: i.name }, b: { node: peer, port } });
    }
  }
  return { nodes, links, activeFaults: [], tick: 0 };
}

export function applyFault(net: NetworkState, lab: Lab, faultId: string): void {
  const fault = lab.fault_pool.find((f) => f.id === faultId);
  if (!fault) throw new Error(`lab ${lab.id}: no fault "${faultId}" in the fault pool`);
  const a = fault.apply;
  const node = net.nodes[a.node];
  if (!node) throw new Error(`lab ${lab.id}: fault "${faultId}" names unknown node "${a.node}"`);
  if ('remove_route' in a) node.routes = node.routes.filter((r) => r.dst !== a.remove_route);
  else if ('set_route' in a) {
    node.routes = node.routes.filter((r) => r.dst !== a.set_route.dst);
    node.routes.push({ dst: a.set_route.dst, ...(a.set_route.via ? { via: a.set_route.via } : {}), ...(a.set_route.dev ? { dev: a.set_route.dev } : {}) });
  } else if ('set_interface_admin' in a) {
    const iface = node.interfaces.find((i) => i.name === a.set_interface_admin.name);
    if (!iface) throw new Error(`lab ${lab.id}: fault "${faultId}" names unknown interface "${a.set_interface_admin.name}" on ${a.node}`);
    iface.admin = a.set_interface_admin.admin;
  } else node.ipForwarding = a.set_ip_forwarding;
  net.activeFaults.push(faultId);
}

/** The healthy topology with the given faults applied; the lab's default fault when none is given. */
export function buildNetwork(lab: Lab, opts: BuildOptions = {}): NetworkState {
  const net = healthy(lab);
  for (const f of opts.faults ?? [lab.default_fault]) applyFault(net, lab, f);
  return net;
}
