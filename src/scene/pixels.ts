// Pixel-art textures for the scene, drawn from token colors only (STY-03b, A11Y-04). Pure data, so they build
// without a canvas and test in Node. NearestFilter keeps the pixels hard.
import { DataTexture, NearestFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace } from 'three';
import type { Health } from '../core/scoring/health.ts';

export const PIXEL_SIZE = 16;
type RGB = [number, number, number];
const INK: RGB = [0x15, 0x13, 0x0f];
const CARD: RGB = [0xf7, 0xf3, 0xe8];
const MARIGOLD: RGB = [0xff, 0xb8, 0x00];
const VERMILION: RGB = [0xff, 0x3b, 0x1f];
const STONE: RGB = [0xa5, 0x9f, 0x8f];
const WHITE: RGB = [0xff, 0xff, 0xff];

function canvas(n = PIXEL_SIZE): { d: Uint8Array; set: (x: number, y: number, c: RGB) => void } {
  const d = new Uint8Array(n * n * 4);
  const set = (x: number, y: number, c: RGB) => {
    if (x < 0 || y < 0 || x >= n || y >= n) return;
    // Row 0 is the bottom row in a DataTexture; flip so drawings read top-down.
    const i = ((n - 1 - y) * n + x) * 4;
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
  };
  return { d, set };
}

/** A 16 px badge per state, after the five states in reference/style-preview.html. */
export function markPixels(h: Health): Uint8Array {
  const n = PIXEL_SIZE;
  const { d, set } = canvas();
  const fill: RGB = h === 'aging' ? MARIGOLD : h === 'down' ? VERMILION : h === 'locked' ? STONE : CARD;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) set(x, y, fill);
  // Hatch for aging and locked: a 1 px diagonal every 4 px.
  if (h === 'aging' || h === 'locked') for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if ((x + y) % 4 === 0) set(x, y, INK);
  // Border: solid, dotted (locked), or dashed (unseen), 2 px.
  for (let i = 0; i < n; i++) {
    const on = h === 'locked' ? i % 4 < 2 : h === 'unseen' ? i % 6 < 4 : true;
    for (const t of [0, 1]) {
      if (on) { set(i, t, INK); set(i, n - 1 - t, INK); set(t, i, INK); set(n - 1 - t, i, INK); }
      else { set(i, t, CARD); set(i, n - 1 - t, CARD); set(t, i, CARD); set(n - 1 - t, i, CARD); }
    }
  }
  if (h === 'healthy') for (let y = 6; y < 10; y++) for (let x = 6; x < 10; x++) set(x, y, INK);
  if (h === 'aging') for (let y = 5; y < 11; y++) for (let x = 5; x < 11; x++) set(x, y, x < 8 ? INK : CARD);
  if (h === 'down') for (let i = 4; i < 12; i++) { set(i, i, INK); set(i + 1, i, INK); set(15 - i, i, INK); set(14 - i, i, INK); }
  if (h === 'unseen') for (let i = 4; i < 12; i++) { set(i, 7, INK); set(i, 8, INK); set(7, i, INK); set(8, i, INK); }
  return d;
}

/** A hollow ink triangle on clear: the misconception mark (SCR-10b). */
export function trianglePixels(): Uint8Array {
  const n = PIXEL_SIZE;
  const { d, set } = canvas();
  // Apex at the top center, base along row 13; edges 2 px wide.
  for (let y = 2; y <= 13; y++) {
    const half = Math.round(((y - 2) / 11) * 6.5);
    for (const t of [0, 1]) { set(7 - half + t, y, INK); set(8 + half - t, y, INK); }
  }
  for (let x = 1; x < n - 1; x++) { set(x, 13, INK); set(x, 12, INK); }
  return d;
}

/** White diagonal stripes on clear, 8 px period. Tinted ink per instance and laid over the fill. */
export function hatchPixels(): Uint8Array {
  const { d, set } = canvas(8);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((x + y) % 8 < 2) set(x, y, WHITE);
  return d;
}

function texture(data: Uint8Array, n: number): DataTexture {
  const t = new DataTexture(data, n, n, RGBAFormat);
  t.magFilter = NearestFilter;
  t.minFilter = NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

const marks = new Map<Health, DataTexture>();
export function markTexture(h: Health): DataTexture {
  let t = marks.get(h);
  if (!t) { t = texture(markPixels(h), PIXEL_SIZE); marks.set(h, t); }
  return t;
}

let triangle: DataTexture | null = null;
export function triangleTexture(): DataTexture {
  if (!triangle) triangle = texture(trianglePixels(), PIXEL_SIZE);
  return triangle;
}

let hatch: DataTexture | null = null;
export function hatchTexture(): DataTexture {
  if (!hatch) {
    hatch = texture(hatchPixels(), 8);
    hatch.wrapS = RepeatWrapping;
    hatch.wrapT = RepeatWrapping;
    hatch.repeat.set(2.5, 2.5);
  }
  return hatch;
}
