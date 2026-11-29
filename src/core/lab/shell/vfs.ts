// Virtual filesystem per node. Virtual files are computed from node state; written files are kept in memory
// and cleared when the lab resets (the runtime builds fresh node objects).
import type { NodeState } from '../model.ts';

const DIRS = ['/', '/etc', '/proc', '/proc/sys', '/proc/sys/net', '/proc/sys/net/ipv4', '/root', '/tmp'];

export class Vfs {
  private files = new Map<string, string>();
  private readonly node: NodeState;
  constructor(node: NodeState) { this.node = node; }

  private virtual(path: string): string | undefined {
    if (path === '/etc/hostname') return `${this.node.hostname}\n`;
    if (path === '/proc/sys/net/ipv4/ip_forward') return `${this.node.ipForwarding ? 1 : 0}\n`;
    return undefined;
  }

  isDir(path: string): boolean {
    return DIRS.includes(path);
  }

  read(path: string): string | undefined {
    return this.files.get(path) ?? this.virtual(path);
  }

  write(path: string, data: string, append: boolean): string | null {
    const dir = path.slice(0, path.lastIndexOf('/')) || '/';
    if (!this.isDir(dir)) return 'No such file or directory';
    if (this.isDir(path)) return 'Is a directory';
    if (this.virtual(path) !== undefined) return 'Permission denied';
    this.files.set(path, append ? (this.files.get(path) ?? '') + data : data);
    return null;
  }

  list(path: string): string[] | null {
    if (!this.isDir(path)) return null;
    const prefix = path === '/' ? '/' : `${path}/`;
    const names = new Set<string>();
    const add = (p: string) => {
      if (p !== path && p.startsWith(prefix)) names.add(p.slice(prefix.length).split('/')[0]!);
    };
    DIRS.forEach(add);
    [...this.files.keys()].forEach(add);
    if (path === '/etc') names.add('hostname');
    if (path === '/proc/sys/net/ipv4') names.add('ip_forward');
    return [...names].sort();
  }
}

const cache = new WeakMap<NodeState, Vfs>();
export function vfsFor(node: NodeState): Vfs {
  let v = cache.get(node);
  if (!v) { v = new Vfs(node); cache.set(node, v); }
  return v;
}
