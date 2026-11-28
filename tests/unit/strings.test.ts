import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateStructure } from '../../scripts/copy-lint.ts';
import { strings } from '../../src/ui/strings.ts';

const root = path.resolve(import.meta.dirname, '../..');
const load = (name: string): unknown =>
  JSON.parse(readFileSync(path.join(root, 'tests/fixtures/copy', name), 'utf8'));

describe('strings file structure (VOX-03, VOX-04, VOX-05a, VOX-06)', () => {
  it('src/ui/strings.ts satisfies every structure rule', () => {
    expect(validateStructure(strings)).toEqual([]);
  });

  it.each([
    ['bad-missing-plain.json', /plain/],
    ['bad-empty-no-action.json', /action/],
    ['bad-error-no-fix.json', /fix/],
    ['bad-instruction-differs.json', /identical/],
  ])('rejects %s', (file, msg) => {
    const problems = validateStructure(load(file));
    expect(problems.length).toBeGreaterThan(0);
    expect(problems.map((p) => p.message).join('\n')).toMatch(msg);
  });

  it('accepts the valid fixture', () => {
    expect(validateStructure(load('ok.json'))).toEqual([]);
  });
});
