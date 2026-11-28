import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');

async function lint(rel: string): Promise<string[]> {
  const eslint = new ESLint({ cwd: root });
  const [res] = await eslint.lintFiles([path.join(root, rel)]);
  return (res?.messages ?? []).map((m) => `${m.ruleId}: ${m.message}`);
}

describe('import boundaries (NFR-01b)', () => {
  it.each([
    ['core imports ui', 'tests/fixtures/lint/core/imports-ui.ts'],
    ['core imports data', 'tests/fixtures/lint/core/imports-data.ts'],
    ['core imports src/content', 'tests/fixtures/lint/core/imports-content.ts'],
    ['core imports three', 'tests/fixtures/lint/core/imports-three.ts'],
    ['core references document', 'tests/fixtures/lint/core/uses-document.ts'],
    ['data imports ui', 'tests/fixtures/lint/data/imports-ui.ts'],
    ['scripts imports ui', 'tests/fixtures/lint/scripts/imports-ui.ts'],
  ])('fails: %s', async (_name, file) => {
    expect((await lint(file)).length).toBeGreaterThan(0);
  });

  it('passes: core importing core', async () => {
    expect(await lint('tests/fixtures/lint/core/ok.ts')).toEqual([]);
  });
});
