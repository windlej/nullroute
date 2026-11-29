// Layer 2 resolution within one switch fabric and VLAN (LAB-03).
import type { LinkEnd, NetworkState } from '../model.ts';

export interface ArpResponder { node: string; iface: string; mac: string; path: string[] }

function peerOf(net: NetworkState, end: LinkEnd): LinkEnd | null {
  for (const l of net.links) {
    if (l.a.node === end.node && l.a.port === end.port) return l.b;
    if (l.b.node === end.node && l.b.port === end.port) return l.a;
  }
  return null;
}

/** The link end on the far side of `nodeId`'s interface or port, or null when it has no link. */
export function linkPeer(net: NetworkState, nodeId: string, port: string): LinkEnd | null {
  return peerOf(net, { node: nodeId, port });
}

/**
 * Broadcast an ARP request for `targetIp` out of `ifaceName` on `nodeId`. The request floods across
 * switch ports in the same VLAN. Returns the node that owns the address on an up interface, with the
 * path of nodes the frame crossed, or null when nobody answers.
 */
export function resolveArp(net: NetworkState, nodeId: string, ifaceName: string, targetIp: string): ArpResponder | null {
  const start = peerOf(net, { node: nodeId, port: ifaceName });
  if (!start) return null;
  const seen = new Set<string>([`${nodeId}/${ifaceName}`]);
  const queue: { end: LinkEnd; path: string[] }[] = [{ end: start, path: [nodeId] }];
  while (queue.length) {
    const { end, path } = queue.shift()!;
    const key = `${end.node}/${end.port}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const node = net.nodes[end.node];
    if (!node) continue;
    if (node.type === 'switch') {
      const inPort = node.ports.find((p) => p.name === end.port);
      if (!inPort) continue;
      for (const p of node.ports) {
        if (p.name === end.port || p.vlan !== inPort.vlan) continue;
        const next = peerOf(net, { node: node.id, port: p.name });
        if (next) queue.push({ end: next, path: [...path, node.id] });
      }
    } else {
      const iface = node.interfaces.find((i) => i.name === end.port);
      if (iface && iface.admin === 'up' && iface.ip?.addr === targetIp) {
        return { node: node.id, iface: iface.name, mac: iface.mac, path: [...path, node.id] };
      }
    }
  }
  return null;
}
