import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export interface TokenFailure {
  token: string;
  hex: string;
  hue: number;
  saturation: number;
}

/** Hue in degrees, saturation 0..1 (HSL). */
export function hexToHsl(hex: string): { h: number; s: number } {
  let v = hex.replace('#', '');
  if (v.length === 3) v = [...v].map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  if (d === 0) return { h: 0, s: 0 };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s };
}

/** Fails any custom-property hex color with hue 75..165 degrees and saturation above 15 percent (STY-04b). */
export function checkTokens(file: string): TokenFailure[] {
  const css = readFileSync(file, 'utf8');
  const failures: TokenFailure[] = [];
  for (const m of css.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{3,8})\b/g)) {
    const [, token, hex] = m as unknown as [string, string, string];
    const { h, s } = hexToHsl(hex);
    if (h >= 75 && h <= 165 && s > 0.15) failures.push({ token, hex, hue: Math.round(h), saturation: Math.round(s * 100) / 100 });
  }
  return failures;
}

function main() {
  const files = process.argv.slice(2);
  if (files.length === 0) files.push('src/styles/tokens.css');
  let failed = 0;
  for (const f of files) {
    for (const x of checkTokens(f)) {
      console.error(`${f}: ${x.token} ${x.hex}: hue ${x.hue}, saturation ${x.saturation} (green range 75-165, above 0.15)`);
      failed++;
    }
  }
  if (failed) process.exit(1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
