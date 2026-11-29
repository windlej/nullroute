// `ip addr`, `ip link`, `ip route`, `ip neigh` (T25b, LAB-02). Output follows the iproute2 shapes; golden files are
// synthetic and unverified (CL-052). Anything else prints a not-simulated line naming the option.
import { connectedRoutes, inSubnet, ipToInt, maskInt, networkOf, parseCidr, type Iface, type NodeState, type Route } from '../../../model.ts';
import { linkPeer } from '../../../sim/arp.ts';
import { routeTable } from '../../../sim/route.ts';
import { notSimulated } from '../not-simulated.ts';
import { fail, ok, type CmdCtx, type CmdResult } from './types.ts';

const unsupported = (opt: string): CmdResult => ({ ...fail(`${notSimulated('ip', `option '${opt}'`)}\n`, 1) });

const OBJECTS: Record<string, 'addr' | 'link' | 'route' | 'neigh'> = {
  a: 'addr', addr: 'addr', address: 'addr',
  l: 'link', link: 'link',
  r: 'route', route: 'route',
  n: 'neigh', neigh: 'neigh', neighbor: 'neigh', neighbour: 'neigh',
};

function hasCarrier(c: CmdCtx, i: Iface): boolean {
  return i.admin === 'up' && linkPeer(c.ctx.net(), c.node.id, i.name) !== null;
}

function flags(c: CmdCtx, i: Iface): string {
  return i.admin === 'down' ? '<BROADCAST,MULTICAST>' : hasCarrier(c, i) ? '<BROADCAST,MULTICAST,UP,LOWER_UP>' : '<NO-CARRIER,BROADCAST,MULTICAST,UP>';
}
function state(c: CmdCtx, i: Iface): string {
  return i.admin === 'down' || !hasCarrier(c, i) ? 'DOWN' : 'UP';
}

function brd(ip: { addr: string; prefix: number }): string {
  const bc = (ipToInt(networkOf(ip)) | (~maskInt(ip.prefix) >>> 0)) >>> 0;
  return [(bc >>> 24) & 255, (bc >>> 16) & 255, (bc >>> 8) & 255, bc & 255].join('.');
}

/** Resolves `dev NAME` or a bare NAME after `show`. */
function parseDev(args: string[]): { dev?: string; extra?: string } {
  const rest = args[0] === 'show' || args[0] === 'list' || args[0] === 'ls' ? args.slice(1) : args;
  if (rest.length === 0) return {};
  if (rest[0] === 'dev') return rest.length === 2 ? { dev: rest[1]! } : { extra: rest[2] ?? 'dev' };
  if (rest.length === 1 && !rest[0]!.startsWith('-')) return { dev: rest[0]! };
  return { extra: rest[0]! };
}

function selected(c: CmdCtx, dev: string | undefined): { list: Iface[]; error?: CmdResult } {
  if (dev === undefined) return { list: c.node.interfaces };
  const i = c.node.interfaces.find((x) => x.name === dev);
  if (!i) return { list: [], error: fail(`Device "${dev}" does not exist.\n`, 1) };
  return { list: [i] };
}

function indexOf(node: NodeState, i: Iface): number {
  return node.interfaces.indexOf(i) + 2;
}

function addr(args: string[], c: CmdCtx): CmdResult {
  if (args.length > 0 && !['show', 'list', 'ls'].includes(args[0]!) && args[0] !== 'dev' && !c.node.interfaces.some((i) => i.name === args[0])) return unsupported(args[0]!);
  const p = parseDev(args);
  if (p.extra !== undefined) return unsupported(p.extra);
  const sel = selected(c, p.dev);
  if (sel.error) return sel.error;
  let out = '';
  if (p.dev === undefined) {
    out += '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000\n';
    out += '    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00\n';
    out += '    inet 127.0.0.1/8 scope host lo\n       valid_lft forever preferred_lft forever\n';
  }
  for (const i of sel.list) {
    out += `${indexOf(c.node, i)}: ${i.name}: ${flags(c, i)} mtu 1500 qdisc fq_codel state ${state(c, i)} group default qlen 1000\n`;
    out += `    link/ether ${i.mac} brd ff:ff:ff:ff:ff:ff\n`;
    if (i.ip) out += `    inet ${i.ip.addr}/${i.ip.prefix} brd ${brd(i.ip)} scope global ${i.name}\n       valid_lft forever preferred_lft forever\n`;
  }
  return ok(out);
}

function link(args: string[], c: CmdCtx): CmdResult {
  if (args[0] === 'set') {
    const rest = args.slice(1);
    const name = rest[0] === 'dev' ? rest[1] : rest[0];
    const tail = rest.slice(rest[0] === 'dev' ? 2 : 1);
    if (name === undefined) return fail('Usage: ip link set DEVICE { up | down }\n', 1);
    const bad = tail.find((t) => t !== 'up' && t !== 'down');
    if (bad !== undefined) return unsupported(bad);
    if (tail.length !== 1) return unsupported(tail[1] ?? 'set');
    const iface = c.node.interfaces.find((i) => i.name === name);
    if (!iface) return fail(`Cannot find device "${name}"\n`, 1);
    const next = tail[0] as 'up' | 'down';
    if (iface.admin !== next) {
      iface.admin = next;
      if (next === 'down') c.node.neighbors = c.node.neighbors.filter((n) => n.dev !== iface.name);
      c.ctx.emit({ t: 'state_changed', node: c.node.id, what: `${iface.name} admin ${next}` });
    }
    return ok();
  }
  if (args.length > 0 && !['show', 'list', 'ls'].includes(args[0]!) && args[0] !== 'dev' && !c.node.interfaces.some((i) => i.name === args[0])) return unsupported(args[0]!);
  const p = parseDev(args);
  if (p.extra !== undefined) return unsupported(p.extra);
  const sel = selected(c, p.dev);
  if (sel.error) return sel.error;
  let out = '';
  if (p.dev === undefined) {
    out += '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN mode DEFAULT group default qlen 1000\n';
    out += '    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00\n';
  }
  for (const i of sel.list) {
    out += `${indexOf(c.node, i)}: ${i.name}: ${flags(c, i)} mtu 1500 qdisc fq_codel state ${state(c, i)} mode DEFAULT group default qlen 1000\n`;
    out += `    link/ether ${i.mac} brd ff:ff:ff:ff:ff:ff\n`;
  }
  return ok(out);
}

function devFor(node: NodeState, r: Route): string | undefined {
  return routeTable(node).find((t) => t.kind !== 'connected' && t.dst === r.dst && t.via === r.via)?.dev ?? r.dev;
}

function routeText(node: NodeState): string {
  return routeTable(node).map((r) => {
    if (r.kind === 'connected') return `${r.dst} dev ${r.dev} proto kernel scope link src ${r.src}\n`;
    return `${r.dst}${r.via ? ` via ${r.via}` : ''}${r.dev ? ` dev ${r.dev}` : ''}${r.kind === 'static' ? ' proto static' : ''}\n`;
  }).join('');
}

function normDst(s: string): string | { error: string } {
  if (s === 'default') return 'default';
  try {
    const c = s.includes('/') ? parseCidr(s) : { addr: s, prefix: 32 };
    ipToInt(c.addr);
    if (networkOf(c) !== c.addr) return { error: 'Error: Invalid prefix for given prefix length.\n' };
    return `${c.addr}/${c.prefix}`;
  } catch {
    return { error: `Error: inet prefix is expected rather than "${s}".\n` };
  }
}

function route(args: string[], c: CmdCtx): CmdResult {
  const verb = args[0];
  if (verb === undefined || verb === 'show' || verb === 'list' || verb === 'ls') {
    const rest = args.slice(1);
    if (rest.length > 0) return unsupported(rest[0]!);
    return ok(routeText(c.node));
  }
  if (verb !== 'add' && verb !== 'del' && verb !== 'delete') return unsupported(verb);
  const [dstArg, ...opts] = args.slice(1);
  if (dstArg === undefined) return fail('Error: argument "" is wrong: prefix expected\n', 1);
  let via: string | undefined;
  let dev: string | undefined;
  for (let i = 0; i < opts.length; i += 2) {
    const k = opts[i]!;
    const v = opts[i + 1];
    if (k === 'via') { if (v === undefined) return fail('Error: argument "via" needs a value\n', 1); via = v; }
    else if (k === 'dev') { if (v === undefined) return fail('Error: argument "dev" needs a value\n', 1); dev = v; }
    else return unsupported(k);
  }
  const dst = normDst(dstArg);
  if (typeof dst !== 'string') return fail(dst.error, 1);
  if (via !== undefined) {
    try { ipToInt(via); } catch { return fail(`Error: inet address is expected rather than "${via}".\n`, 1); }
  }
  if (dev !== undefined && !c.node.interfaces.some((i) => i.name === dev)) return fail(`Cannot find device "${dev}"\n`, 1);
  if (verb === 'add') {
    if (via === undefined && dev === undefined) return { ...fail(`${notSimulated('ip', "route without 'via' or 'dev'")}\n`) };
    if (c.node.routes.some((r) => r.dst === dst)) return fail('RTNETLINK answers: File exists\n', 2);
    if (via !== undefined) {
      const on = connectedRoutes(c.node).find((k) => { const cp = parseCidr(k.dst); return inSubnet(via!, cp.addr, cp.prefix) && (dev === undefined || dev === k.dev); });
      if (!on) return fail('Error: Nexthop has invalid gateway.\n', 2);
    }
    c.node.routes.push({ dst, ...(via ? { via } : {}), ...(dev ? { dev } : {}) });
    c.ctx.emit({ t: 'state_changed', node: c.node.id, what: `route ${dst} added` });
    return ok();
  }
  const idx = c.node.routes.findIndex((r) => r.dst === dst && (via === undefined || r.via === via) && (dev === undefined || devFor(c.node, r) === dev));
  if (idx < 0) return fail('RTNETLINK answers: No such process\n', 2);
  c.node.routes.splice(idx, 1);
  c.ctx.emit({ t: 'state_changed', node: c.node.id, what: `route ${dst} deleted` });
  return ok();
}

function neigh(args: string[], c: CmdCtx): CmdResult {
  const rest = args[0] === 'show' || args[0] === 'list' ? args.slice(1) : args;
  if (rest.length > 0) return unsupported(rest[0]!);
  return ok(c.node.neighbors.map((n) => (n.mac ? `${n.ip} dev ${n.dev} lladdr ${n.mac} ${n.state}\n` : `${n.ip} dev ${n.dev} ${n.state}\n`)).join(''));
}

export function ip(args: string[], c: CmdCtx): CmdResult {
  const rest = args[0] === '-4' ? args.slice(1) : args;
  const obj = rest[0];
  if (obj === undefined) return { ...fail('Usage: ip [ OPTIONS ] OBJECT { COMMAND | help }\n', 1) };
  if (obj.startsWith('-')) return unsupported(obj);
  const kind = OBJECTS[obj];
  if (!kind) return unsupported(obj);
  const sub = rest.slice(1);
  const res = { addr, link, route, neigh }[kind](sub, c);
  return { ...res, canonical: `ip ${kind}` };
}
