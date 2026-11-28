// Fails when a module directory in src/core has no unit test file (NFR-01a).
// A module is covered when some tests/unit/**/*.test.ts imports a path under core/<module>/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

function walk(dir: string, out: string[]): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.test.ts')) out.push(p);
  }
  return out;
}

export function modulesWithoutTests(root: string = path.resolve(here, '..')): string[] {
  const coreDir = path.join(root, 'src/core');
  if (!fs.existsSync(coreDir)) return [];
  const modules = fs.readdirSync(coreDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  const sources = walk(path.join(root, 'tests/unit'), []).map((f) => fs.readFileSync(f, 'utf8'));
  return modules.filter((m) => {
    const re = new RegExp(`core/${m}/`);
    return !sources.some((s) => re.test(s));
  }).sort();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const missing = modulesWithoutTests();
  if (missing.length) {
    console.error(`src/core modules with no unit test file: ${missing.join(', ')}`);
    process.exit(1);
  }
}
