// MAP-11: the scene is full-bleed behind windows and the graph fills the free area; under 900 px the list leads (T71).
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const assets = path.resolve(import.meta.dirname, '../../dist/assets');
const sceneFiles = fs.readdirSync(assets).filter((f) => f.endsWith('.js') && fs.readFileSync(path.join(assets, f), 'utf8').includes('WebGLRenderer'));

test.describe('desktop 1440x900', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('the canvas covers the viewport and the graph fills the free area (MAP-11)', async ({ page }) => {
    await page.goto('/#/grid');
    const canvas = page.getByTestId('scene-canvas');
    await expect(canvas).toHaveAttribute('data-ready', 'true');
    await expect(canvas).toHaveAttribute('data-positions', /net-arp/);
    const box = (await canvas.boundingBox())!;
    expect(box.x).toBe(0);
    expect(box.y).toBe(0);
    expect(box.width).toBe(1440);
    expect(box.height).toBe(900);
    const free = (await page.locator('.grid-view .free-area').boundingBox())!;
    const pos = Object.values(JSON.parse((await canvas.getAttribute('data-positions'))!) as Record<string, [number, number]>);
    expect(pos.length).toBe(5);
    for (const [x, y] of pos) {
      expect(x).toBeGreaterThanOrEqual(free.x);
      expect(x).toBeLessThanOrEqual(free.x + free.width);
      expect(y).toBeGreaterThanOrEqual(free.y);
      expect(y).toBeLessThanOrEqual(free.y + free.height);
    }
    const xs = pos.map((p) => p[0]), ys = pos.map((p) => p[1]);
    const span = Math.max((Math.max(...xs) - Math.min(...xs)) / free.width, (Math.max(...ys) - Math.min(...ys)) / free.height);
    expect(span).toBeGreaterThanOrEqual(0.5);
  });

  test('windows float over the scene and the wordmark is the only title (MAP-11)', async ({ page }) => {
    await page.goto('/#/grid');
    await expect(page.locator('.list-window')).toBeVisible();
    await expect(page.locator('.filters-window')).toBeVisible();
    await expect(page.getByTestId('grid-outages')).toBeVisible();
    const size = await page.locator('h1.wordmark').evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
    expect(size).toBeGreaterThanOrEqual(96);
    const page2 = await page.evaluate(() => document.documentElement.scrollHeight);
    expect(page2).toBeLessThanOrEqual(900);
  });

  test('the review queue sits in a window with the scene beside it (MAP-11)', async ({ page }) => {
    await page.goto('/#/review');
    await expect(page.getByTestId('review-window')).toBeVisible();
    await expect(page.getByTestId('scene-stage')).toBeVisible();
  });

  test('views without the scene hide the stage (MAP-11)', async ({ page }) => {
    await page.goto('/#/grid');
    await expect(page.getByTestId('scene-canvas')).toHaveAttribute('data-ready', 'true');
    await page.goto('/#/settings');
    await expect(page.getByTestId('scene-stage')).toBeHidden();
  });
});

test.describe('phone 390x844', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the list is the default view and the scene chunk waits for the toggle (MAP-11, MAP-05)', async ({ page }) => {
    const log: string[] = [];
    page.on('request', (r) => { if (sceneFiles.some((f) => r.url().endsWith(f))) log.push(r.url()); });
    await page.goto('/#/grid');
    await expect(page.getByTestId('concept-row').first()).toBeVisible();
    await page.waitForTimeout(500);
    expect(log).toEqual([]);
    await expect(page.getByTestId('scene-canvas')).toHaveCount(0);
    const toggle = page.getByRole('button', { name: 'Scene', exact: true });
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => log.length).toBeGreaterThan(0);
    await expect(page.getByTestId('scene-canvas')).toHaveAttribute('data-ready', 'true');
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBeLessThanOrEqual(390);
  });
});
