// MAP-10: the forecast scrubber projects state at now plus N days and writes nothing (T73).
import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { newCardState, reviewCard } from '../../src/core/srs/fsrs.ts';
import { fixedClock } from '../../src/core/srs/clock.ts';
import type { Bundle } from '../../src/core/schema/index.ts';

const bundle = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../public/content.json'), 'utf8')) as Bundle;
const DAY = 86_400_000;

async function seed(page: Page): Promise<void> {
  const t = Date.now() - DAY;
  const cards = bundle.cards.filter((c) => c.concept === 'net-cidr-subnet-masks')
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

/** Row counts per table plus the settings rows, read straight from IndexedDB. */
const snapshot = (page: Page) => page.evaluate(() => new Promise<string>((resolve) => {
  const open = indexedDB.open('nullroute');
  open.onsuccess = () => {
    const db = open.result;
    const names = [...db.objectStoreNames];
    const tx = db.transaction(names, 'readonly');
    const out: Record<string, unknown> = {};
    for (const n of names) {
      const r = n === 'settings' ? tx.objectStore(n).getAll() : tx.objectStore(n).count();
      r.onsuccess = () => { out[n] = r.result; };
    }
    tx.oncomplete = () => resolve(JSON.stringify(out, Object.keys(out).sort()));
  };
}));

test('scrubbing to 90 days by keyboard shows the date, the projected count, and projected health, and writes nothing (MAP-10)', async ({ page }) => {
  await seed(page);
  await page.goto('/#/grid');
  const health = page.locator('[data-testid="concept-row"][data-id="net-cidr-subnet-masks"] [data-testid="health"]');
  await expect(health).toHaveAttribute('data-health', 'aging');
  await page.waitForTimeout(500);
  const before = await snapshot(page);

  const range = page.getByTestId('forecast-range');
  await range.focus();
  await page.keyboard.press('End');
  await expect(page.getByTestId('forecast-readout')).toHaveAttribute('data-days', '90');
  const d = new Date(Date.now() + 90 * DAY);
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  await expect(page.getByTestId('forecast-date')).toHaveText(iso);
  await expect(page.getByTestId('forecast-outages')).toHaveText(/^\d+$/);
  await expect(health).toHaveAttribute('data-health', 'down');
  await expect(page.getByTestId('forecast-sticker')).toBeVisible();
  const canvas = page.getByTestId('scene-canvas');
  await expect(canvas).toHaveAttribute('data-health', /"net-cidr-subnet-masks":"down"/);

  await page.keyboard.press('Home');
  await expect(health).toHaveAttribute('data-health', 'aging');
  await expect(page.getByTestId('forecast-sticker')).toHaveCount(0);
  await page.waitForTimeout(300);
  expect(await snapshot(page)).toBe(before);
});
