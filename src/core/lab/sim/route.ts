// Longest-prefix route lookup (LAB-03). Connected routes come from up interfaces; static routes need a
// gateway on a connected network.
import { connectedRoutes, inSubnet, ipToInt, parseCidr, type NodeState } from '../model.ts';

export interface RouteHit {
  dst: string;
  dev: string;
  /** Source address: the egress interface's IP. */
  src: string;
  /** The address to resolve at layer 2: the gateway, or the destination itself when on-link. */
  nextHop: string;
  via?: string;
  kind: 'connected' | 'static';
}

function prefixOf(dst: string): { net: string; prefix: number } {
  if (dst === 'default') return { net: '0.0.0.0', prefix: 0 };
  const c = parseCidr(dst);
  return { net: c.addr, prefix: c.prefix };
}

export function lookupRoute(node: NodeState, dstIp: string): RouteHit | null {
  ipToInt(dstIp);
  const connected = connectedRoutes(node);
  let best: (RouteHit & { prefix: number }) | null = null;
  const consider = (hit: RouteHit, prefix: number) => {
    if (best === null || prefix > best.prefix || (prefix === best.prefix && hit.kind === 'connected' && best.kind === 'static')) {
      best = { ...hit, prefix };
    }
  };
  for (const c of connected) {
    const p = prefixOf(c.dst);
    if (inSubnet(dstIp, p.net, p.prefix)) consider({ dst: c.dst, dev: c.dev!, src: c.src, nextHop: dstIp, kind: 'connected' }, p.prefix);
  }
  for (const r of node.routes) {
    const p = prefixOf(r.dst);
    if (!inSubnet(dstIp, p.net, p.prefix)) continue;
    if (r.via !== undefined) {
      const onLink = connected.find((c) => {
        const cp = prefixOf(c.dst);
        return inSubnet(r.via!, cp.net, cp.prefix) && (r.dev === undefined || r.dev === c.dev);
      });
      if (!onLink) continue;
      consider({ dst: r.dst, dev: onLink.dev!, src: onLink.src, nextHop: r.via, via: r.via, kind: 'static' }, p.prefix);
    } else if (r.dev !== undefined) {
      const c = connected.find((x) => x.dev === r.dev);
      if (c) consider({ dst: r.dst, dev: r.dev, src: c.src, nextHop: dstIp, kind: 'static' }, p.prefix);
    }
  }
  if (best === null) return null;
  const { prefix: _prefix, ...hit } = best as RouteHit & { prefix: number };
  void _prefix;
  return hit;
}

export interface TableRow {
  dst: string;
  kind: 'connected' | 'kernel' | 'static';
  via?: string;
  /** Absent when the route cannot resolve to an up interface (inactive). */
  dev?: string;
  src?: string;
}

function sortKey(dst: string): [number, number] {
  const p = prefixOf(dst);
  return [dst === 'default' ? -1 : ipToInt(p.net), p.prefix];
}

/** Every route on a node, in table order: default first, then by network and prefix length. */
export function routeTable(node: NodeState): TableRow[] {
  const rows: TableRow[] = [];
  const connected = connectedRoutes(node);
  for (const r of node.routes) {
    let dev = r.dev;
    if (dev === undefined && r.via !== undefined) {
      dev = connected.find((x) => { const cp = parseCidr(x.dst); return inSubnet(r.via!, cp.addr, cp.prefix); })?.dev;
    }
    rows.push({ dst: r.dst, kind: r.proto === 'static' ? 'static' : 'kernel', ...(r.via ? { via: r.via } : {}), ...(dev ? { dev } : {}) });
  }
  for (const k of connected) rows.push({ dst: k.dst, kind: 'connected', dev: k.dev!, src: k.src });
  return rows.sort((a, b) => {
    const [an, ap] = sortKey(a.dst); const [bn, bp] = sortKey(b.dst);
    return an - bn || ap - bp;
  });
}
