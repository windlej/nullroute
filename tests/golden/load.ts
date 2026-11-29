// Golden file loader. A golden file is a header of `# key: value` lines, a line `---`, then the expected output.
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';

export interface Golden {
  file: string;
  status: string;
  release: string;
  captureDate: string;
  node: string;
  command: string;
  /** Lines run on the same session before `command`. */
  setup: string[];
  /** Fault ids to apply, or empty for the lab's default fault. */
  faults: string[];
  expected: string;
}

export function loadGolden(file: string): Golden {
  const text = fs.readFileSync(file, 'utf8');
  const cut = text.indexOf('\n---\n');
  if (cut < 0) throw new Error(`${file}: no --- line`);
  const head: Record<string, string[]> = {};
  for (const line of text.slice(0, cut).split('\n')) {
    const m = /^# ([a-z ]+): ?(.*)$/.exec(line);
    if (!m) throw new Error(`${file}: bad header line "${line}"`);
    (head[m[1]!] ??= []).push(m[2]!);
  }
  const one = (k: string) => {
    const v = head[k]?.[0];
    if (v === undefined) throw new Error(`${file}: header "${k}" missing`);
    return v;
  };
  return {
    file, status: one('status'), release: one('release'), captureDate: one('capture date'),
    node: head['node']?.[0] ?? '', command: head['command']?.[0] ?? '', setup: head['setup'] ?? [],
    faults: (head['faults']?.[0] ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    expected: text.slice(cut + 5),
  };
}

export function goldenFiles(dir: string): string[] {
  return fs.readdirSync(dir).filter((f) => f.endsWith('.txt') && f !== 'prompts.txt' && f !== 'errors.txt').sort().map((f) => path.join(dir, f));
}

export function pinned(root: string): Record<string, string> {
  const y = parse(fs.readFileSync(path.join(root, 'docs/pinned-versions.yaml'), 'utf8')) as { packages: Record<string, string>; captured: string };
  return { ...y.packages, captured: y.captured };
}
