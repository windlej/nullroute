import { test, expect } from '@playwright/test';

test('a fresh profile loads to the Grid with no welcome modal (VOX-01)', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/#\/grid$/);
  await expect(page.getByRole('heading', { level: 2, name: 'Grid' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('concept-row').first()).toBeVisible();
});

test('opening the review queue then returning to the site root reopens the review queue (VOX-01a)', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/#\/grid$/);
  await page.getByRole('link', { name: 'Review queue' }).click();
  await expect(page).toHaveURL(/#\/review$/);
  await expect(page.getByRole('heading', { name: 'Review queue' })).toBeVisible();
  await page.waitForTimeout(300);
  await page.goto('/');
  await expect(page).toHaveURL(/#\/review$/);
});

test('detail pages are not remembered as the last view', async ({ page }) => {
  await page.goto('/#/dashboard');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await page.waitForTimeout(300);
  await page.goto('/#/concept/net-arp');
  await expect(page.getByTestId('why-it-matters')).toBeVisible();
  await page.waitForTimeout(300);
  await page.goto('/');
  await expect(page).toHaveURL(/#\/dashboard$/);
});

test('the home view has no sentence-length text (VOX-01)', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('concept-row').first()).toBeVisible();
  const longest = await page.evaluate(() => {
    const walker = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT);
    let max = 0;
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement!;
      if (el.closest('.sr-only, .ticker')) continue;
      const words = (n.textContent ?? '').trim().split(/\s+/).filter(Boolean).length;
      max = Math.max(max, words);
    }
    return max;
  });
  expect(longest).toBeLessThanOrEqual(5);
});
