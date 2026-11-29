import { test, expect } from '@playwright/test';

test('a fresh profile has linux and frr enabled (PLT-02c)', async ({ page }) => {
  await page.goto('/#/settings');
  await expect(page.getByLabel('Linux')).toBeChecked();
  await expect(page.getByLabel('FRR')).toBeChecked();
});

test('with frr disabled, frr cards are not queued and frr views do not show (PLT-06)', async ({ page }) => {
  await page.goto('/#/settings');
  await page.getByLabel('New cards per day').fill('50');
  await page.getByLabel('New cards per day').blur();
  await page.waitForTimeout(300);
  await page.goto('/#/review');
  await page.reload();
  await expect(page.getByText(/Card 1 of 15\b/)).toBeVisible();

  await page.goto('/#/concept/net-default-gateway');
  await expect(page.getByTestId('platform-view')).toHaveCount(1);

  await page.goto('/#/settings');
  await page.getByLabel('FRR').uncheck();
  await expect(page.getByLabel('FRR')).not.toBeChecked();
  await page.waitForTimeout(300);

  await page.goto('/#/review');
  await page.reload();
  await expect(page.getByText(/Card 1 of 14\b/)).toBeVisible();

  await page.goto('/#/concept/net-default-gateway');
  await expect(page.getByTestId('why-it-matters')).toBeVisible();
  await expect(page.getByTestId('platform-view')).toHaveCount(0);

  await page.goto('/#/settings');
  await page.reload();
  await expect(page.getByLabel('FRR')).not.toBeChecked();
});
