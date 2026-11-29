// `show ip route`, `show interface`, `show running-config` (T51c). Output shapes are synthetic and unverified (CL-052).
import { linkPeer } from '../../../sim/arp.ts';
import { routeTable } from '../../../sim/route.ts';
import type { Iface, NodeState } from '../../../model.ts';
import { messages } from '../messages.ts';
import type { FrrCtx, FrrOut } from './types.ts';

const CODES = `Codes: K - kernel route, C - connected, S - static, R - RIP,
       O - OSPF, I - IS-IS, B - BGP, E - EIGRP, N - NHRP,
       T - Table, v - VNC, V - VNC-Direct, A - Babel, F - PBR,
       f - OpenFabric, t - Table-Direct,
       > - selected route, * - FIB route, q - queued, r - rejected, b - backup

`;
/** Virtual uptime; golden comparison masks it. */
const UPTIME = '00:00:10';

export function showIpRoute(c: FrrCtx): FrrOut {
  let out = CODES;
  for (const r of routeTable(c.node)) {
    const dst = r.dst === 'default' ? '0.0.0.0/0' : r.dst;
    if (r.kind === 'connected') out += `C>* ${dst} is directly connected, ${r.dev}, ${UPTIME}\n`;
    else if (r.kind === 'kernel') { if (r.dev) out += `K>* ${dst} [0/0] via ${r.via}, ${r.dev}, ${UPTIME}\n`; }
    else if (r.dev) out += `S>* ${dst} [1/0] ${r.via ? `via ${r.via}, ${r.dev}` : `is directly connected, ${r.dev}`}, ${UPTIME}\n`;
    else out += `S   ${dst} [1/0] via ${r.via} inactive\n`;
  }
  return { stdout: out };
}

function ifaceText(c: FrrCtx, i: Iface, index: number): string {
  const carrier = i.admin === 'up' && linkPeer(c.net, c.node.id, i.name) !== null;
  const head = i.admin === 'down' ? `Interface ${i.name} is down` : `Interface ${i.name} is up, line protocol is ${carrier ? 'up' : 'down'}`;
  const flags = i.admin === 'down' ? '<BROADCAST,MULTICAST>' : carrier ? '<UP,BROADCAST,RUNNING,MULTICAST>' : '<UP,BROADCAST,MULTICAST>';
  return `${head}
  Link ups:       0    last: (never)
  Link downs:     0    last: (never)
  vrf: default
${i.description ? `  Description: ${i.description}\n` : ''}  index ${index} metric 0 mtu 1500 speed 10000 txqlen 1000
  flags: ${flags}
  Type: Ethernet
  HWaddr: ${i.mac}
${i.ip ? `  inet ${i.ip.addr}/${i.ip.prefix}\n` : ''}  protodown: off
`;
}

const LOOPBACK = `Interface lo is up, line protocol is up
  Link ups:       0    last: (never)
  Link downs:     0    last: (never)
  vrf: default
  index 1 metric 0 mtu 65536 speed 0
  flags: <UP,LOOPBACK,RUNNING>
  Type: Loopback
  protodown: off
`;

export function showInterface(c: FrrCtx): FrrOut {
  const name = c.args[0];
  if (name !== undefined) {
    const idx = c.node.interfaces.findIndex((i) => i.name === name);
    if (idx < 0) return { stderr: messages.noInterface(name), exitCode: 1 };
    return { stdout: ifaceText(c, c.node.interfaces[idx]!, idx + 2) };
  }
  return { stdout: LOOPBACK + c.node.interfaces.map((i, n) => ifaceText(c, i, n + 2)).join('') };
}

function runningConfig(node: NodeState): string {
  let out = `Building configuration...\n\nCurrent configuration:\n!\nfrr defaults traditional\nhostname ${node.frrHostname ?? node.hostname}\n!\n`;
  for (const i of node.interfaces) {
    out += `interface ${i.name}\n`;
    if (i.description) out += ` description ${i.description}\n`;
    if (i.ip) out += ` ip address ${i.ip.addr}/${i.ip.prefix}\n`;
    if (i.admin === 'down') out += ' shutdown\n';
    out += 'exit\n!\n';
  }
  const statics = node.routes.filter((r) => r.proto === 'static');
  for (const r of statics) out += `ip route ${r.dst === 'default' ? '0.0.0.0/0' : r.dst} ${r.via ?? r.dev}\n`;
  if (statics.length) out += '!\n';
  out += `${node.ipForwarding ? 'ip forwarding' : 'no ip forwarding'}\n!\nend\n`;
  return out;
}

export const showRunningConfig = (c: FrrCtx): FrrOut => ({ stdout: runningConfig(c.node) });
