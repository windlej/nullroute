// DEV-01: production output carries neither the demo fixture nor the demo database name (T68).
import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkDemoExcluded } from '../../scripts/demo-exclusion-check.ts';

const dirs: string[] = [];
function tmp(files: Record<string, string>): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'nr-demo-'));
  dirs.push(d);
  for (const [f, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    fs.writeFileSync(path.join(d, f), body);
  }
  return d;
}
afterEach(() => { while (dirs.length) fs.rmSync(dirs.pop()!, { recursive: true, force: true }); });

describe('demo exclusion check (DEV-01)', () => {
  it('fails an output that names the demo database and names the file', () => {
    const r = checkDemoExcluded(tmp({ 'assets/index.js': 'openDb("nullroute-demo")' }));
    expect(r.ok).toBe(false);
    expect(r.errors.join('\n')).toMatch(/assets\/index\.js/);
  });
  it('fails an output that contains the fixture marker', () => {
    expect(checkDemoExcluded(tmp({ 'a.js': 'x="NULL ROUTE DEMO FIXTURE"' })).ok).toBe(false);
  });
  it('passes a clean output', () => {
    expect(checkDemoExcluded(tmp({ 'a.js': 'openDb("nullroute")' })).ok).toBe(true);
  });
});
