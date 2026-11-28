// Local frontmatter split. No gray-matter (design.md). YAML 1.2 via `yaml`, so dates stay strings.
import { parse } from 'yaml';

export interface Split { data: unknown; body: string; bodyStartLine: number }

export function splitFrontmatter(text: string): Split {
  const lines = text.split('\n');
  if (lines[0]?.trim() !== '---') throw new Error('no frontmatter: file must start with ---');
  let end = -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i]?.trim() === '---') { end = i; break; }
  }
  if (end < 0) throw new Error('no frontmatter: closing --- not found');
  const data = parse(lines.slice(1, end).join('\n'));
  return { data, body: lines.slice(end + 1).join('\n'), bodyStartLine: end + 2 };
}

/** H2 titles in a Markdown body, skipping fenced code. */
export function extractH2(body: string): string[] {
  const out: string[] = [];
  let fence = false;
  for (const line of body.split('\n')) {
    if (/^\s*```/.test(line)) { fence = !fence; continue; }
    if (fence) continue;
    const m = /^##\s+(.+?)\s*#*\s*$/.exec(line);
    if (m && !line.startsWith('###')) out.push(m[1]!);
  }
  return out;
}
