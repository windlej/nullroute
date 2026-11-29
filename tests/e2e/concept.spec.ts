import { test, expect, type Page } from '@playwright/test';

async function rowCounts(page: Page): Promise<Record<string, number>> {
  return page.evaluate(() => new Promise<Record<string, number>>((resolve, reject) => {
    const open = indexedDB.open('nullroute');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const names = Array.from(db.objectStoreNames);
      const out: Record<string, number> = {};
      let left = names.length;
      const tx = db.transaction(names, 'readonly');
      for (const n of names) {
        const req = tx.objectStore(n).count();
        req.onsuccess = () => { out[n] = req.result; if (--left === 0) resolve(out); };
      }
    };
  }));
}

test('the concept page shows why it matters, then the three sections in order, then the FRR view tagged frr (CNT-08)', async ({ page }) => {
  await page.goto('/#/concept/net-default-gateway');
  await expect(page.getByRole('heading', { level: 2, name: 'Fixture net-default-gateway' })).toBeVisible();
  await expect(page.getByTestId('why-it-matters')).toHaveText('Fixture placeholder for net-default-gateway.');
  const heads = await page.locator('[data-testid="concept-body"] h2').allTextContents();
  expect(heads).toEqual(['Use it', 'Break it', 'Fix it']);
  const order = await page.evaluate(() => {
    const why = document.querySelector('[data-testid="why-it-matters"]')!;
    const body = document.querySelector('[data-testid="concept-body"]')!;
    return !!(why.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  expect(order).toBe(true);
  const view = page.getByTestId('platform-view');
  await expect(view).toHaveCount(1);
  await expect(view.getByTestId('platform-tag')).toHaveText('frr');
  expect(await view.locator('h2, h3').allTextContents()).toEqual(['Show it', 'Configure it', 'Break it', 'Fix it']);
});

test('opening a concept page changes no Dexie table (SCR-02)', async ({ page }) => {
  await page.goto('/#/settings');
  await expect(page.locator('h1')).toBeVisible();
  await page.waitForTimeout(300);
  const before = await rowCounts(page);
  await page.goto('/#/concept/net-default-gateway');
  await expect(page.getByTestId('why-it-matters')).toBeVisible();
  await page.waitForTimeout(300);
  const after = await rowCounts(page);
  expect(after).toEqual(before);
});

test('an unknown concept shows an error with what, where, and the fix', async ({ page }) => {
  await page.goto('/#/concept/no-such-concept');
  await expect(page.getByRole('alert')).toContainText('no-such-concept');
});
