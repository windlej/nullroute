// STY-03b, A11Y-04: pixel textures use token colors only and differ per health state (T71).
import { describe, it, expect } from 'vitest';
import { markPixels, hatchPixels, trianglePixels, PIXEL_SIZE } from '../../src/scene/pixels.ts';

const TOKENS = new Set(['15130f', 'f7f3e8', 'eee8d8', 'a59f8f', 'ffb800', 'ff3b1f', 'cfc7b1', 'ffffff']);
const hex = (d: Uint8Array, i: number) => [d[i]!, d[i + 1]!, d[i + 2]!].map((v) => v.toString(16).padStart(2, '0')).join('');

function colors(d: Uint8Array): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i < d.length; i += 4) if (d[i + 3]! > 0) out.add(hex(d, i));
  return out;
}

describe('pixel textures (T71)', () => {
  it('each health mark uses token colors only, fully opaque or fully clear', () => {
    for (const h of ['healthy', 'aging', 'down', 'locked', 'unseen'] as const) {
      const d = markPixels(h);
      expect(d.length).toBe(PIXEL_SIZE * PIXEL_SIZE * 4);
      for (const c of colors(d)) expect(TOKENS, `${h} ${c}`).toContain(c);
      for (let i = 3; i < d.length; i += 4) expect([0, 255]).toContain(d[i]);
    }
  });
  it('the five marks differ pixel for pixel, so state never rests on color alone', () => {
    const marks = (['healthy', 'aging', 'down', 'locked', 'unseen'] as const).map((h) => {
      const d = markPixels(h);
      // compare shape only: which pixels are ink
      return Array.from({ length: PIXEL_SIZE * PIXEL_SIZE }, (_, i) => (hex(d, i * 4) === '15130f' && d[i * 4 + 3] ? 1 : 0)).join('');
    });
    expect(new Set(marks).size).toBe(5);
  });
  it('the misconception triangle is ink on clear (SCR-10b)', () => {
    const d = trianglePixels();
    expect(colors(d)).toEqual(new Set(['15130f']));
    let clear = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] === 0) clear++;
    expect(clear).toBeGreaterThan(PIXEL_SIZE * PIXEL_SIZE / 2);
  });
  it('the hatch is white stripes on clear, tinted per instance', () => {
    const d = hatchPixels();
    expect(colors(d)).toEqual(new Set(['ffffff']));
    let clear = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] === 0) clear++;
    expect(clear).toBeGreaterThan(0);
  });
});
