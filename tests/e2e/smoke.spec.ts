import { test, expect } from '@playwright/test';

test('built page loads', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('NULL ROUTE');
});
