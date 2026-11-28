import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkBudget, LIMITS } from '../../scripts/budget-check.ts';

const root = path.resolve(import.meta.dirname, '../..');
const dirs: string[] = [];
function tmp(): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'nr-budget-'));
  dirs.push(d);
  return d;
}
afterEach(() => { while (dirs.length) fs.rmSync(dirs.pop()!, { recursive: true, force: true }); });

describe('budget check (NFR-04b)', () => {
  it('limits are 90 percent of 20,000 files and 25 MiB', () => {
    expect(LIMITS.maxFiles).toBe(18000);
    expect(LIMITS.maxBytes).toBe(22.5 * 1024 * 1024);
  });
  it('fails an output with 18,000 files', () => {
    const d = tmp();
    for (let i = 0; i < 18000; i++) fs.writeFileSync(path.join(d, `f${i}.txt`), '');
    const r = checkBudget(d);
    expect(r.ok).toBe(false);
    expect(r.errors.join('\n')).toMatch(/18000 files/);
  });
  it('passes an output with 17,999 files', () => {
    const d = tmp();
    for (let i = 0; i < 17999; i++) fs.writeFileSync(path.join(d, `f${i}.txt`), '');
    expect(checkBudget(d).ok).toBe(true);
  });
  it('fails a 22.5 MiB file and names it', () => {
    const d = tmp();
    const f = path.join(d, 'big.bin');
    fs.closeSync(fs.openSync(f, 'w'));
    fs.truncateSync(f, 22.5 * 1024 * 1024);
    const r = checkBudget(d);
    expect(r.ok).toBe(false);
    expect(r.errors.join('\n')).toMatch(/big\.bin/);
  });
  it('counts nested files', () => {
    const d = tmp();
    fs.mkdirSync(path.join(d, 'a/b'), { recursive: true });
    fs.writeFileSync(path.join(d, 'a/b/x'), 'x');
    expect(checkBudget(d).files).toBe(1);
  });
});

describe('deploy config (NFR-03b, NFR-03c, NFR-05a)', () => {
  it('index.html sets connect-src self', () => {
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    expect(html).toMatch(/http-equiv="Content-Security-Policy"[^>]*connect-src 'self'/);
  });
  it('the repo has no functions directory or wrangler file', () => {
    expect(fs.existsSync(path.join(root, 'functions'))).toBe(false);
    const names = fs.readdirSync(root).filter((n) => /^wrangler\./.test(n));
    expect(names).toEqual([]);
  });
  it('the built index.html keeps the CSP when dist exists', () => {
    const p = path.join(root, 'dist/index.html');
    if (!fs.existsSync(p)) return;
    expect(fs.readFileSync(p, 'utf8')).toMatch(/connect-src 'self'/);
  });
});
