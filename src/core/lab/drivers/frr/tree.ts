// Keyword tree and resolver (T51b, PLT-04b). One tree per mode. A tree is written as one command per line: keywords,
// `<ARG>` placeholders, and a trailing `*` when the simulator runs the command. A command in the tree without `*` is
// valid in vtysh but prints the not-simulated line (LAB-02).

export interface TreeMeta { status: 'unverified' | 'verified'; release: string; captureDate: string }

export type ArgKind = 'ifname' | 'ipv4' | 'prefix' | 'word' | 'num' | 'line';

interface TreeNode {
  keywords: Map<string, TreeNode>;
  args: { kind: ArgKind; node: TreeNode }[];
  /** The line may end here. */
  terminal: boolean;
  simulated: boolean;
}
export interface Tree { root: TreeNode; meta: TreeMeta }

export type Resolution =
  | { kind: 'ok'; canonical: string; keywords: string[]; args: string[]; simulated: boolean }
  | { kind: 'unknown' | 'incomplete' | 'ambiguous' };

const ARG_NAMES: Record<string, ArgKind> = {
  '<IFNAME>': 'ifname', '<A.B.C.D>': 'ipv4', '<A.B.C.D/M>': 'prefix', '<WORD>': 'word', '<NUM>': 'num', '<LINE>': 'line',
};

const newNode = (): TreeNode => ({ keywords: new Map(), args: [], terminal: false, simulated: false });

export function parseSpec(spec: string, meta: TreeMeta): Tree {
  const root = newNode();
  for (const raw of spec.split('\n')) {
    const text = raw.trim();
    if (text === '' || text.startsWith('#')) continue;
    const words = text.split(/\s+/);
    const simulated = words[words.length - 1] === '*';
    if (simulated) words.pop();
    let node = root;
    for (const w of words) {
      const kind = ARG_NAMES[w];
      if (w.startsWith('<') && kind === undefined) throw new Error(`tree spec: unknown argument "${w}" in "${text}"`);
      if (kind === undefined) {
        let next = node.keywords.get(w);
        if (!next) { next = newNode(); node.keywords.set(w, next); }
        node = next;
      } else {
        let slot = node.args.find((a) => a.kind === kind);
        if (!slot) { slot = { kind, node: newNode() }; node.args.push(slot); }
        node = slot.node;
      }
    }
    node.terminal = true;
    node.simulated = simulated;
  }
  return { root, meta };
}

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
function isIpv4(s: string): boolean {
  const m = IPV4.exec(s);
  return m !== null && m.slice(1).every((p) => Number(p) <= 255);
}

function matchesArg(kind: ArgKind, tok: string): boolean {
  switch (kind) {
    case 'ipv4': return isIpv4(tok);
    case 'prefix': {
      const [a, p] = tok.split('/');
      return a !== undefined && p !== undefined && isIpv4(a) && /^\d{1,2}$/.test(p) && Number(p) <= 32;
    }
    case 'num': return /^\d+$/.test(tok);
    case 'ifname': return /^[A-Za-z][A-Za-z0-9_.:/-]*$/.test(tok);
    case 'word': case 'line': return true;
  }
}

/** Resolves a line against one tree. Keywords match by unambiguous prefix; an exact keyword always wins. */
export function resolve(tree: Tree, line: string): Resolution {
  const tokens = line.trim().split(/\s+/).filter(Boolean);
  let node = tree.root;
  const keywords: string[] = [];
  const args: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i]!;
    const lower = tok.toLowerCase();
    const names = [...node.keywords.keys()];
    const exact = names.find((k) => k === lower);
    const partial = exact ? [exact] : names.filter((k) => k.startsWith(lower));
    if (partial.length > 1) return { kind: 'ambiguous' };
    if (partial.length === 1) {
      keywords.push(partial[0]!);
      node = node.keywords.get(partial[0]!)!;
      continue;
    }
    const slot = node.args.find((a) => matchesArg(a.kind, tok));
    if (!slot) return { kind: 'unknown' };
    if (slot.kind === 'line') { args.push(tokens.slice(i).join(' ')); node = slot.node; break; }
    args.push(tok);
    node = slot.node;
  }
  if (!node.terminal) return { kind: 'incomplete' };
  return { kind: 'ok', canonical: keywords.join(' '), keywords, args, simulated: node.simulated };
}
