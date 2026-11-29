// Configuration commands on the shared node state (T51c). Messages are unverified (CL-052).
import { ipToInt, networkOf, parseCidr, type Iface } from '../../../model.ts';
import { messages } from '../messages.ts';
import type { FrrCtx, FrrOut, FrrHandler } from './types.ts';

const fail = (stderr: string): FrrOut => ({ stderr, exitCode: 1 });

function routeKey(prefix: string): string | null {
  try {
    const c = parseCidr(prefix);
    if (networkOf(c) !== c.addr) return null;
    return c.prefix === 0 ? 'default' : `${c.addr}/${c.prefix}`;
  } catch { return null; }
}

function target(c: FrrCtx): { via?: string; dev?: string } {
  const t = c.args[1]!;
  try { ipToInt(t); return { via: t }; } catch { return { dev: t }; }
}

function iface(c: FrrCtx): Iface {
  return c.node.interfaces.find((i) => i.name === c.iface)!;
}

const setAdmin = (admin: 'up' | 'down'): FrrHandler => (c) => {
  const i = iface(c);
  if (i.admin !== admin) {
    i.admin = admin;
    if (admin === 'down') c.node.neighbors = c.node.neighbors.filter((n) => n.dev !== i.name);
    c.emit({ t: 'state_changed', node: c.node.id, what: `${i.name} admin ${admin}` });
  }
  return {};
};

export const configHandlers: Record<string, FrrHandler> = {
  'config:hostname': (c) => { c.node.frrHostname = c.args[0]!; return {}; },
  'config:ip route': (c) => {
    const dst = routeKey(c.args[0]!);
    if (dst === null) return fail(messages.inconsistent());
    const t = target(c);
    if (t.dev !== undefined && !c.node.interfaces.some((i) => i.name === t.dev)) return fail(messages.noInterface(t.dev));
    if (!c.node.routes.some((r) => r.proto === 'static' && r.dst === dst && r.via === t.via && r.dev === t.dev)) {
      c.node.routes.push({ dst, ...(t.via ? { via: t.via } : {}), ...(t.dev ? { dev: t.dev } : {}), proto: 'static' });
      c.emit({ t: 'state_changed', node: c.node.id, what: `route ${dst} added` });
    }
    return {};
  },
  'config:no ip route': (c) => {
    const dst = routeKey(c.args[0]!);
    const t = target(c);
    const idx = dst === null ? -1 : c.node.routes.findIndex((r) => r.proto === 'static' && r.dst === dst && r.via === t.via && r.dev === t.dev);
    if (idx < 0) return fail(messages.noStaticRoute());
    c.node.routes.splice(idx, 1);
    c.emit({ t: 'state_changed', node: c.node.id, what: `route ${dst} deleted` });
    return {};
  },
  'config:ip forwarding': (c) => { c.node.ipForwarding = true; c.emit({ t: 'state_changed', node: c.node.id, what: 'ip forwarding on' }); return {}; },
  'config:no ip forwarding': (c) => { c.node.ipForwarding = false; c.emit({ t: 'state_changed', node: c.node.id, what: 'ip forwarding off' }); return {}; },
  'config-if:ip address': (c) => {
    const i = iface(c);
    const a = parseCidr(c.args[0]!);
    if (i.ip && (i.ip.addr !== a.addr || i.ip.prefix !== a.prefix)) return fail(messages.secondaryAddress());
    i.ip = a;
    c.emit({ t: 'state_changed', node: c.node.id, what: `${i.name} address ${a.addr}/${a.prefix}` });
    return {};
  },
  'config-if:no ip address': (c) => {
    const i = iface(c);
    const a = parseCidr(c.args[0]!);
    if (!i.ip || i.ip.addr !== a.addr || i.ip.prefix !== a.prefix) return fail(messages.noAddress());
    i.ip = null;
    c.node.neighbors = c.node.neighbors.filter((n) => n.dev !== i.name);
    c.emit({ t: 'state_changed', node: c.node.id, what: `${i.name} address removed` });
    return {};
  },
  'config-if:shutdown': setAdmin('down'),
  'config-if:no shutdown': setAdmin('up'),
  'config-if:description': (c) => { iface(c).description = c.args[0]!; return {}; },
};
