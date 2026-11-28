// Fails when a .svelte file contains a <style> block (STY-05, CL-056).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function walk(dir: string, out: string[]): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.svelte')) out.push(p);
  }
  return out;
}

export function findStyleBlocks(files: string[] = walk(path.join(root, 'src'), [])): string[] {
  const found: string[] = [];
  for (const f of files) {
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((l, i) => {
      if (/<style[\s>]/i.test(l)) found.push(`${path.relative(root, f)}:${i + 1}: <style> block in .svelte file; move the CSS to src/styles/ (STY-05)`);
    });
  }
  return found;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const found = findStyleBlocks();
  if (found.length) {
    console.error(found.join('\n'));
    process.exit(1);
  }
}
