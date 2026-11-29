import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';

async function count(page: Page, store: string): Promise<number> {
  return page.evaluate((s) => new Promise<number>((resolve, reject) => {
    const open = indexedDB.open('nullroute');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const req = open.result.transaction(s, 'readonly').objectStore(s).count();
      req.onsuccess = () => resolve(req.result);
    };
  }), store);
}

test('new-card cap of 5 queues 5 new cards (SRS-02)', async ({ page }) => {
  await page.goto('/#/settings');
  await page.getByLabel('New cards per day').fill('5');
  await page.getByLabel('New cards per day').blur();
  await page.goto('/#/review');
  await page.reload();
  await expect(page.getByText(/Card 1 of 5\b/)).toBeVisible();
});

test('changing mastery weights changes the example M to the value from scoring.md (SCR-01)', async ({ page }) => {
  await page.goto('/#/settings');
  await expect(page.getByTestId('mastery-example')).toHaveText('0.850');
  await page.getByLabel('Retrievability weight').fill('0.2');
  await page.getByLabel('Lab weight').fill('0.2');
  await page.getByLabel('Teach-back weight').fill('0.6');
  // (0.2 * 0.9 + 0.2 * 1.0 + 0.6 * 0.5) / 1.0
  await expect(page.getByTestId('mastery-example')).toHaveText('0.680');
});

test('intensity and plain labels survive a reload (STY-01, STY-02)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Static', exact: true }).click();
  await page.getByLabel('Plain labels').check();
  await expect(page.locator('h1')).toHaveText('Null Route');
  // Wait for the write to land before reloading.
  await expect.poll(() => page.evaluate(() => new Promise<unknown>((resolve) => {
    const open = indexedDB.open('nullroute');
    open.onsuccess = () => {
      const req = open.result.transaction('settings', 'readonly').objectStore('settings').get('plainLabels');
      req.onsuccess = () => resolve(req.result?.value);
    };
  }))).toBe(true);
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/intensity-2/);
  await expect(page.locator('h1')).toHaveText('Null Route');
  await expect(page.getByLabel('Plain labels')).toBeChecked();
});

test('export then import restores the review history (DAT-02a, DAT-02b)', async ({ page }) => {
  await page.goto('/#/review');
  await page.getByRole('button', { name: 'Show answer' }).click();
  await page.getByRole('button', { name: 'Good', exact: true }).click();
  await expect.poll(() => count(page, 'reviews')).toBe(1);

  await page.goto('/#/settings');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export progress' }).click()]);
  const file = await download.path();
  const exported = JSON.parse(fs.readFileSync(file, 'utf8'));
  expect(exported.schemaVersion).toBe(1);
  expect(exported.contentHash).toMatch(/^[0-9a-f]{64}$/);
  expect(exported.tables.reviews).toHaveLength(1);

  // Wipe the reviews, then import the file.
  await page.evaluate(() => new Promise<void>((resolve) => {
    const open = indexedDB.open('nullroute');
    open.onsuccess = () => {
      const tx = open.result.transaction(['reviews', 'cards'], 'readwrite');
      tx.objectStore('reviews').clear();
      tx.objectStore('cards').clear();
      tx.oncomplete = () => resolve();
    };
  }));
  expect(await count(page, 'reviews')).toBe(0);
  await page.getByLabel('Import progress file').setInputFiles(file);
  await expect(page.getByTestId('import-result')).toContainText('1');
  await expect.poll(() => count(page, 'reviews')).toBe(1);
  await expect.poll(() => count(page, 'cards')).toBe(1);
});
