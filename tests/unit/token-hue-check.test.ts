import { execFileSync } from 'node:child_process';
import path from 'node:path';
import stylelint from 'stylelint';
import { describe, expect, it } from 'vitest';
import { checkTokens, hexToHsl } from '../../scripts/token-hue-check.ts';

const root = path.resolve(import.meta.dirname, '../..');
const fx = (n: string) => path.join(root, 'tests/fixtures/style', n);

async function lint(name: string) {
  const res = await stylelint.lint({ files: fx(name), configFile: path.join(root, 'stylelint.config.js') });
  return res.results.flatMap((r) => r.warnings);
}

describe('style lint (STY-03a, STY-05)', () => {
  it.each([
    'bad-gradient.css',
    'bad-radial.css',
    'bad-blur-shadow.css',
    'bad-text-shadow.css',
    'bad-filter.css',
    'bad-backdrop.css',
  ])('fails %s', async (f) => {
    expect((await lint(f)).length).toBeGreaterThan(0);
  });

  it.each(['ok-shadow.css', 'ok-multi.css'])('passes %s', async (f) => {
    expect(await lint(f)).toEqual([]);
  });

  it('app CSS under src passes', async () => {
    const res = await stylelint.lint({ files: path.join(root, 'src/**/*.css'), configFile: path.join(root, 'stylelint.config.js') });
    expect(res.results.flatMap((r) => r.warnings)).toEqual([]);
  });
});

describe('token hue check (STY-04b)', () => {
  it('computes hue and saturation', () => {
    const { h, s } = hexToHsl('#3CB371');
    expect(Math.round(h)).toBe(147);
    expect(s).toBeGreaterThan(0.15);
  });

  it('fails a #3CB371 token', () => {
    const fails = checkTokens(fx('bad-green-token.css'));
    expect(fails.map((f) => f.token)).toEqual(['--leaf']);
  });

  it('passes the palette tokens', () => {
    expect(checkTokens(fx('ok-tokens.css'))).toEqual([]);
    expect(checkTokens(path.join(root, 'src/styles/tokens.css'))).toEqual([]);
  });

  it('CLI exits non-zero on a green token', () => {
    expect(() => execFileSync('node', ['scripts/token-hue-check.ts', fx('bad-green-token.css')], { cwd: root, stdio: 'pipe' })).toThrow();
    execFileSync('node', ['scripts/token-hue-check.ts'], { cwd: root, stdio: 'pipe' });
  });
});
