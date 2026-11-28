import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export interface Problem {
  path: string;
  message: string;
}

const KINDS = ['label', 'instruction', 'error', 'empty'];
const EMOJI = /\p{Extended_Pictographic}/u;

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function isEntry(v: unknown): v is Record<string, unknown> {
  return isObj(v) && typeof v.kind === 'string';
}

/** Every string leaf, with its path. */
function leaves(node: unknown, at: string, out: { path: string; text: string }[] = []) {
  if (typeof node === 'string') out.push({ path: at, text: node });
  else if (isObj(node)) for (const [k, v] of Object.entries(node)) leaves(v, at ? `${at}.${k}` : k, out);
  return out;
}

const normalize = (s: string) => s.replace(/[’‘]/g, "'").toLowerCase();

/** Content rules: no exclamation marks, no emoji, no banned words (VOX-05b). */
export function lintCopy(tree: unknown, banned: string[]): Problem[] {
  const problems: Problem[] = [];
  const bannedNorm = banned.map(normalize);
  for (const { path: at, text } of leaves(tree, '')) {
    if (at.endsWith('.kind')) continue;
    if (text.includes('!')) problems.push({ path: at, message: 'exclamation mark' });
    if (EMOJI.test(text)) problems.push({ path: at, message: 'emoji' });
    const n = normalize(text);
    for (const w of bannedNorm) {
      const re = new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z])`);
      if (re.test(n)) problems.push({ path: at, message: `banned word "${w}"` });
    }
  }
  return problems;
}

function variant(v: unknown, at: string, problems: Problem[], mustMatch: boolean, label = '') {
  const name = label || at;
  if (!isObj(v)) {
    problems.push({ path: at, message: `${name}: missing themed and plain variants` });
    return;
  }
  for (const side of ['themed', 'plain'] as const) {
    const s = v[side];
    if (typeof s !== 'string' || s.trim() === '') {
      problems.push({ path: at, message: `${name}: missing ${side} variant (plain variant required)` });
    }
  }
  if (mustMatch && v.themed !== v.plain) {
    problems.push({ path: at, message: `${name}: themed and plain must be identical` });
  }
}

function checkEntry(e: Record<string, unknown>, at: string, problems: Problem[]) {
  switch (e.kind) {
    case 'label':
      variant(e, at, problems, false);
      break;
    case 'instruction':
      variant(e, at, problems, true);
      break;
    case 'error':
      for (const part of ['what', 'where', 'fix']) {
        if (e[part] === undefined) problems.push({ path: at, message: `error is missing part: ${part}` });
        else variant(e[part], `${at}.${part}`, problems, true, `error ${part}`);
      }
      break;
    case 'empty':
      for (const part of ['text', 'action']) {
        if (e[part] === undefined) problems.push({ path: at, message: `empty state is missing ${part}` });
        else variant(e[part], `${at}.${part}`, problems, false, `empty ${part}`);
      }
      break;
    default:
      problems.push({ path: at, message: `unknown kind "${String(e.kind)}" (expected ${KINDS.join(', ')})` });
  }
}

/** Structure rules (VOX-03, VOX-04, VOX-06). */
export function validateStructure(tree: unknown, at = ''): Problem[] {
  const problems: Problem[] = [];
  if (!isObj(tree)) return [{ path: at, message: 'expected an object' }];
  for (const [k, v] of Object.entries(tree)) {
    const here = at ? `${at}.${k}` : k;
    if (isEntry(v)) checkEntry(v, here, problems);
    else if (isObj(v)) problems.push(...validateStructure(v, here));
    else problems.push({ path: here, message: 'expected a string entry or a group' });
  }
  return problems;
}

export function checkStrings(tree: unknown, banned: string[]): Problem[] {
  return [...validateStructure(tree), ...lintCopy(tree, banned)];
}

async function loadTree(file: string): Promise<unknown> {
  const abs = path.resolve(file);
  if (abs.endsWith('.json')) return JSON.parse(readFileSync(abs, 'utf8'));
  const mod = (await import(pathToFileURL(abs).href)) as { strings?: unknown };
  return mod.strings;
}

async function main() {
  const targets = process.argv.slice(2);
  if (targets.length === 0) targets.push('src/ui/strings.ts');
  const banned = JSON.parse(readFileSync(path.resolve('config/banned-words.json'), 'utf8')) as string[];
  let failed = 0;
  for (const t of targets) {
    for (const p of checkStrings(await loadTree(t), banned)) {
      console.error(`${t}: ${p.path}: ${p.message}`);
      failed++;
    }
  }
  if (failed) process.exit(1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
