// Fails the build at 90 percent of the Cloudflare Pages free-plan limits (NFR-04b).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const LIMITS = { maxFiles: 18000, maxBytes: 22.5 * 1024 * 1024 };

export interface BudgetResult { ok: boolean; files: number; largest: { file: string; bytes: number }; errors: string[] }

export function checkBudget(dir: string): BudgetResult {
  let files = 0;
  const largest = { file: '', bytes: 0 };
  const stack = [dir];
  while (stack.length) {
    const d = stack.pop()!;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) stack.push(p);
      else {
        files++;
        const bytes = fs.statSync(p).size;
        if (bytes > largest.bytes) { largest.file = path.relative(dir, p); largest.bytes = bytes; }
      }
    }
  }
  const errors: string[] = [];
  if (files >= LIMITS.maxFiles) errors.push(`${files} files in ${dir}; limit is ${LIMITS.maxFiles} (90 percent of 20,000)`);
  if (largest.bytes >= LIMITS.maxBytes) errors.push(`${largest.file} is ${largest.bytes} bytes; limit is ${LIMITS.maxBytes} (90 percent of 25 MiB)`);
  return { ok: errors.length === 0, files, largest, errors };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
  const r = checkBudget(dist);
  console.log(`budget: ${r.files} files, largest ${r.largest.file} ${r.largest.bytes} bytes`);
  if (!r.ok) { console.error(r.errors.join('\n')); process.exit(1); }
}
