import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { modulesWithoutTests } from '../../scripts/core-test-files-check.ts';

const root = path.resolve(import.meta.dirname, '../..');
const fx = (n: string) => path.join(root, 'tests/fixtures/core-check', n);

describe('core test-file check (NFR-01a)', () => {
  it('fails a fixture core module with no test file', () => {
    expect(modulesWithoutTests(fx('bad'))).toEqual(['beta']);
  });
  it('passes when every module is imported by a unit test', () => {
    expect(modulesWithoutTests(fx('ok'))).toEqual([]);
  });
  it('passes on the real repo', () => {
    expect(modulesWithoutTests(root)).toEqual([]);
  });
});

describe('CI workflow (NFR-05b)', () => {
  const wf = fs.readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8');
  it('runs on every push and runs lint, check, tests, build, e2e, and the core test-file check', () => {
    expect(wf).toMatch(/on:\s*\n\s*push:/);
    for (const cmd of ['npm run lint', 'npm run check', 'npm test', 'npm run build', 'npm run e2e', 'core-test-files-check']) {
      expect(wf).toContain(cmd);
    }
  });
  it('references no secrets', () => {
    expect(wf).not.toMatch(/secrets\./i);
    expect(wf).not.toMatch(/\bsecrets\b/i);
  });
});
