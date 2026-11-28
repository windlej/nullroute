import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkStrings } from '../../scripts/copy-lint.ts';

const root = path.resolve(import.meta.dirname, '../..');
const fx = (name: string) => path.join(root, 'tests/fixtures/copy', name);
const load = (name: string): unknown => JSON.parse(readFileSync(fx(name), 'utf8'));
const banned: string[] = JSON.parse(readFileSync(path.join(root, 'config/banned-words.json'), 'utf8'));

describe('copy lint (VOX-02, VOX-05b, VOX-05c)', () => {
  it('passes a valid tree', () => {
    expect(checkStrings(load('ok.json'), banned)).toEqual([]);
  });

  it.each([
    ['bad-exclamation.json', /exclamation/],
    ['bad-emoji.json', /emoji/],
    ['bad-banned-word.json', /banned word "welcome"/],
    ['bad-banned-apostrophe.json', /banned word/],
  ])('fails %s', (file, msg) => {
    const problems = checkStrings(load(file), banned);
    expect(problems.length).toBeGreaterThan(0);
    expect(problems.map((p) => p.message).join('\n')).toMatch(msg);
  });

  it('banned list defaults match VOX-05b', () => {
    for (const w of ['hello', 'welcome', 'awesome', 'amazing', 'journey', 'unlock', 'supercharge', 'seamless', 'dive in', 'let’s', 'congratulations']) {
      expect(banned).toContain(w);
    }
  });

  it('CLI exits non-zero on a bad file and zero by default', () => {
    expect(() =>
      execFileSync('node', ['scripts/copy-lint.ts', fx('bad-exclamation.json')], { cwd: root, stdio: 'pipe' }),
    ).toThrow();
    execFileSync('node', ['scripts/copy-lint.ts'], { cwd: root, stdio: 'pipe' });
  });

  it('a golden-file fixture containing "!" is outside the lint (VOX-05c)', () => {
    expect(readFileSync(fx('golden-with-bang.txt'), 'utf8')).toContain('!');
    execFileSync('node', ['scripts/copy-lint.ts'], { cwd: root, stdio: 'pipe' });
  });
});
