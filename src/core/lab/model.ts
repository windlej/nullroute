// Network model types and IPv4 helpers (LAB-01). Plain serializable data, no DOM.
import type { NodeType } from '../schema/index.ts';

export interface IpAddr { addr: string; prefix: number }

export interface Iface {
  name: string;
  ip: IpAddr | null;
  admin: 'up' | 'down';
  mac: string;
  /** Set with `description` in FRR interface mode. */
  description?: string;
}
export interface Route {
  /** 'default' or a CIDR such as 10.0.1.0/24 */
  dst: string;
  via?: string;
  dev?: string;
  /** 'static' for routes configured through FRR; absent for routes added with `ip route` (kernel routes). */
  proto?: 'static';
}
export interface Port { name: string; vlan: number }
export interface NeighborEntry { ip: string; mac: string | null; dev: string; state: 'REACHABLE' | 'FAILED' }
export interface Service { port: number; proto: 'tcp' | 'udp'; state: string }

export interface NodeState {
  id: string;
  type: NodeType;
  os: string;
  routing?: 'frr';
  hostname: string;
  /** The FRR hostname, when `hostname` was set in vtysh. */
  frrHostname?: string;
  shell: boolean;
  ipForwarding: boolean;
  interfaces: Iface[];
  routes: Route[];
  ports: Port[];
  neighbors: NeighborEntry[];
  services: Service[];
}

/** One end of a link: a node and an interface (host or router) or a port (switch). */
export interface LinkEnd { node: string; port: string }
export interface Link { a: LinkEnd; b: LinkEnd }

export interface NetworkState {
  nodes: Record<string, NodeState>;
  links: Link[];
  /** Fault ids applied on load or reset. */
  activeFaults: string[];
  tick: number;
}

export function ipToInt(ip: string): number {
  const p = ip.split('.');
  if (p.length !== 4 || p.some((x) => !/^\d{1,3}$/.test(x) || Number(x) > 255)) throw new Error(`not an IPv4 address: "${ip}"`);
  return ((Number(p[0]) << 24) | (Number(p[1]) << 16) | (Number(p[2]) << 8) | Number(p[3])) >>> 0;
}

export function intToIp(n: number): string {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
}

export function parseCidr(s: string): IpAddr {
  const [addr, p] = s.split('/');
  if (addr === undefined || p === undefined) throw new Error(`not a CIDR address: "${s}"`);
  ipToInt(addr); // throws "not an IPv4 address" for a bad address
  const prefix = Number(p);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) throw new Error(`bad prefix length in "${s}"`);
  return { addr, prefix };
}

export function maskInt(prefix: number): number {
  return prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
}

export function networkOf(ip: IpAddr): string {
  return intToIp((ipToInt(ip.addr) & maskInt(ip.prefix)) >>> 0);
}

export function inSubnet(ip: string, network: string, prefix: number): boolean {
  const m = maskInt(prefix);
  return ((ipToInt(ip) & m) >>> 0) === ((ipToInt(network) & m) >>> 0);
}

/** Connected routes for interfaces that are administratively up (a down interface has none). */
export function connectedRoutes(node: NodeState): (Route & { src: string })[] {
  return node.interfaces
    .filter((i) => i.ip !== null && i.admin === 'up')
    .map((i) => ({ dst: `${networkOf(i.ip!)}/${i.ip!.prefix}`, dev: i.name, src: i.ip!.addr }));
}
