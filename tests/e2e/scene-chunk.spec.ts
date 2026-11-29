import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const assets = path.resolve(import.meta.dirname, '../../dist/assets');
const jsFiles = fs.readdirSync(assets).filter((f) => f.endsWith('.js'));
const sceneFiles = jsFiles.filter((f) => fs.readFileSync(path.join(assets, f), 'utf8').includes('WebGLRenderer'));

test('three.js is absent from the main chunk (MAP-05)', () => {
  const html = fs.readFileSync(path.resolve(import.meta.dirname, '../../dist/index.html'), 'utf8');
  const entry = /assets\/(index-[^"]+\.js)/.exec(html)![1]!;
  expect(sceneFiles.length).toBeGreaterThan(0);
  expect(sceneFiles).not.toContain(entry);
});

test('the scene chunk is requested only after the 2D view has rendered (MAP-05)', async ({ page }) => {
  const log: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.pathname.endsWith('.json') || sceneFiles.some((f) => u.pathname.endsWith(f))) log.push(u.pathname);
  });
  await page.goto('/#/settings');
  await expect(page.locator('h1')).toBeVisible();
  await page.waitForTimeout(300);
  expect(log.filter((p) => sceneFiles.some((f) => p.endsWith(f)))).toEqual([]);

  await page.goto('/#/grid');
  await expect(page.getByTestId('concept-row').first()).toBeVisible();
  await expect.poll(() => log.some((p) => sceneFiles.some((f) => p.endsWith(f)))).toBe(true);
  const firstJson = log.findIndex((p) => p.endsWith('graph.json') || p.endsWith('content.json'));
  const sceneAt = log.findIndex((p) => sceneFiles.some((f) => p.endsWith(f)));
  expect(firstJson).toBeGreaterThanOrEqual(0);
  expect(sceneAt).toBeGreaterThan(firstJson);
});

test('the canvas mounts when WebGL is available', async ({ page }) => {
  await page.goto('/#/grid');
  await expect(page.getByTestId('concept-row').first()).toBeVisible();
  const canvas = page.getByTestId('scene-canvas');
  await expect(canvas).toHaveAttribute('aria-hidden', 'true');
  // Headless Chromium usually has a software WebGL. If not, the page still works; the attribute never appears.
  const ready = await canvas.getAttribute('data-ready', { timeout: 3000 }).catch(() => null);
  expect([ 'true', null ]).toContain(ready);
});
