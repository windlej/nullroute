// `ping -c N ADDRESS` (T25b, LAB-02): iputils output shape, fixed virtual timings (masked by golden comparison).
import { ipToInt } from '../../../model.ts';
import { sendPing, type PingResult } from '../../../sim/engine.ts';
import { notSimulated } from '../not-simulated.ts';
import { fail, type CmdResult } from './types.ts';
import type { CmdCtx } from './types.ts';

const RTT_MS = 0.512;
const line = (e: string) => `${notSimulated('ping', `option '${e}'`)}\n`;

type Kind = 'reply' | 'host' | 'net' | 'ttl' | 'silent';

function classify(r: PingResult): { kind: Kind; from?: string } {
  if (r.ok) return { kind: 'reply' };
  const d = r.drop!;
  if (d.direction === 'reply') return { kind: 'silent' };
  if (d.reason === 'arp_failed' || d.reason === 'link_down') {
    return d.reporter !== undefined ? { kind: 'host', from: d.reporter } : { kind: 'silent' };
  }
  if (d.reason === 'no_route') return d.reporter !== undefined ? { kind: 'net', from: d.reporter } : { kind: 'silent' };
  if (d.reason === 'ttl_expired') return d.reporter !== undefined ? { kind: 'ttl', from: d.reporter } : { kind: 'silent' };
  return { kind: 'silent' };
}

export function ping(args: string[], c: CmdCtx): CmdResult {
  let count: number | undefined;
  let host: string | undefined;
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    if (a === '-c' || /^-c\d+$/.test(a)) {
      const v = a === '-c' ? args[++i] : a.slice(2);
      if (v === undefined || !/^\d+$/.test(v) || Number(v) < 1) return fail(`ping: invalid argument: '${v ?? ''}'\n`, 2);
      count = Number(v);
    } else if (a.startsWith('-')) return fail(line(a), 2);
    else if (host === undefined) host = a;
    else return fail('ping: usage error: only one destination address is allowed\n', 2);
  }
  if (count === undefined) return fail(line('-c').replace('is not simulated', 'is required'), 2);
  if (host === undefined) return fail('ping: usage error: Destination address required\n', 2);
  try { ipToInt(host); } catch { return fail(`ping: ${host}: Name or service not known\n`, 2); }

  const net = c.ctx.net();
  const results: PingResult[] = [];
  for (let n = 0; n < count; n++) {
    const r = sendPing(net, c.node.id, host);
    for (const e of r.events) c.ctx.emit(e);
    results.push(r);
    if (n === 0 && !r.ok && r.drop?.reason === 'no_route' && r.drop.at === c.node.id) {
      return fail('ping: connect: Network is unreachable\n', 2);
    }
  }
  let out = `PING ${host} (${host}) 56(84) bytes of data.\n`;
  let received = 0;
  let errors = 0;
  results.forEach((r, i) => {
    const k = classify(r);
    const seq = i + 1;
    if (k.kind === 'reply') { received += 1; out += `64 bytes from ${host}: icmp_seq=${seq} ttl=${r.ttl} time=${RTT_MS.toFixed(3)} ms\n`; }
    else if (k.kind === 'host') { errors += 1; out += `From ${k.from} icmp_seq=${seq} Destination Host Unreachable\n`; }
    else if (k.kind === 'net') { errors += 1; out += `From ${k.from} icmp_seq=${seq} Destination Net Unreachable\n`; }
    else if (k.kind === 'ttl') { errors += 1; out += `From ${k.from} icmp_seq=${seq} Time to live exceeded\n`; }
  });
  const loss = Math.round(((count - received) / count) * 100);
  out += `\n--- ${host} ping statistics ---\n`;
  out += `${count} packets transmitted, ${received} received, ${errors ? `+${errors} errors, ` : ''}${loss}% packet loss, time ${(count - 1) * 1000 + (received ? 3 : 1)}ms\n`;
  if (received) out += `rtt min/avg/max/mdev = ${RTT_MS.toFixed(3)}/${RTT_MS.toFixed(3)}/${RTT_MS.toFixed(3)}/0.000 ms\n`;
  else if (errors) out += `pipe ${errors}\n`;
  return { stdout: out, stderr: '', exitCode: received > 0 ? 0 : 1 };
}
