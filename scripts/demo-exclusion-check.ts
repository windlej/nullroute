// Fails the build when production output carries the dev:demo fixture or database name (DEV-01).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const NEEDLES = ['nullroute-demo', 'NULL ROUTE DEMO FIXTURE'];

export function checkDemoExcluded(dir: string): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const stack = [dir];
  while (stack.length) {
    const d = stack.pop()!;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { stack.push(p); continue; }
      if (!/\.(js|html|json|css|map|txt)$/.test(e.name)) continue;
      const body = fs.readFileSync(p, 'utf8');
      for (const n of NEEDLES) if (body.includes(n)) errors.push(`${path.relative(dir, p)} contains "${n}"; the dev:demo fixture must not ship. Guard its import with import.meta.env.MODE === 'demo'.`);
    }
  }
  return { ok: errors.length === 0, errors };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = checkDemoExcluded(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist'));
  if (!r.ok) { console.error(r.errors.join('\n')); process.exit(1); }
  console.log('demo exclusion: dist is clean');
}
