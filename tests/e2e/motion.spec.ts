import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { newCardState, reviewCard } from '../../src/core/srs/fsrs.ts';
import { fixedClock } from '../../src/core/srs/clock.ts';
import type { Bundle } from '../../src/core/schema/index.ts';

const bundle = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../public/content.json'), 'utf8')) as Bundle;
const DAY = 86_400_000;

// Stale reviews make nodes Aging or Down, so the scene has something to animate when motion is allowed.
async function seedStale(page: Page): Promise<void> {
  const t = Date.now() - 40 * DAY;
  const cards = bundle.cards.filter((c) => ['net-arp', 'net-ipv4-addressing'].includes(c.concept))
    .map((c) => ({ cardId: c.id, ...reviewCard(newCardState(t), 'good', fixedClock(t)).state, suspended: false, buriedUntil: null }));
  await page.goto('/#/settings');
  await expect(page.locator('h1')).toBeVisible();
  await page.waitForTimeout(300);
  await page.evaluate((rows) => new Promise<void>((resolve) => {
    const open = indexedDB.open('nullroute');
    open.onsuccess = () => {
      const tx = open.result.transaction('cards', 'readwrite');
      for (const c of rows) tx.objectStore('cards').put(c);
      tx.oncomplete = () => resolve();
    };
  }), cards);
}
const frames = async (page: Page) => Number((await page.getByTestId('scene-canvas').getAttribute('data-frames')) ?? '0');

test('with motion allowed, the loop runs while nodes are Aging or Down (control)', async ({ page }) => {
  await seedStale(page);
  await page.goto('/#/grid');
  const canvas = page.getByTestId('scene-canvas');
  await expect(canvas).toHaveAttribute('data-motion', 'true');
  await expect.poll(() => frames(page), { timeout: 4000 }).toBeGreaterThan(0);
});

test('with reduced motion emulated, no animation frame loop runs while idle (A11Y-02)', async ({ page }) => {
  await seedStale(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/grid');
  const canvas = page.getByTestId('scene-canvas');
  await expect(canvas).toHaveAttribute('data-ready', 'true');
  await expect(canvas).toHaveAttribute('data-motion', 'false');
  const a = await frames(page);
  await page.waitForTimeout(1500);
  expect(await frames(page)).toBe(a);
  expect(a).toBe(0);
});

test('at Plain, no node animates (STY-01)', async ({ page }) => {
  await seedStale(page);
  await page.getByRole('button', { name: 'Plain', exact: true }).click();
  await page.goto('/#/grid');
  const canvas = page.getByTestId('scene-canvas');
  await expect(canvas).toHaveAttribute('data-ready', 'true');
  await expect(canvas).toHaveAttribute('data-motion', 'false');
  await page.waitForTimeout(1200);
  expect(await frames(page)).toBe(0);
});
