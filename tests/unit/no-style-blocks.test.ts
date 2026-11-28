import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { findStyleBlocks } from '../../scripts/no-style-blocks.ts';

const root = path.resolve(import.meta.dirname, '../..');
const fx = (n: string) => path.join(root, 'tests/fixtures/style', n);

describe('no style blocks in .svelte files (STY-05, CL-056)', () => {
  it('flags a fixture with a style block, naming file and line', () => {
    const found = findStyleBlocks([fx('bad-style-block.svelte')]);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatch(/bad-style-block\.svelte:3/);
  });
  it('passes a fixture without one', () => {
    expect(findStyleBlocks([fx('ok-no-style.svelte')])).toEqual([]);
  });
  it('passes every .svelte file under src', () => {
    expect(findStyleBlocks()).toEqual([]);
  });
});
