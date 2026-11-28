import { test, expect } from '@playwright/test';

const paper = 'rgb(238, 232, 216)'; // #EEE8D8

test('fresh profile opens at Print with --paper as the page background', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/intensity-1/);
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe(paper);
});

test('the dial changes the root class', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Static' }).click();
  await expect(page.locator('html')).toHaveClass(/intensity-2/);
  await page.getByRole('button', { name: 'Plain' }).click();
  await expect(page.locator('html')).toHaveClass(/intensity-0/);
  await expect(page.getByRole('button', { name: 'Plain' })).toHaveAttribute('aria-pressed', 'true');
});

test('the plain-labels toggle swaps a themed label for its plain variant', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('NULL ROUTE');
  await page.getByLabel('Plain labels').check();
  await expect(page.locator('h1')).toHaveText('Null Route');
});

test('reduced motion: root attribute set and no animation runs at level 2', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Static' }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-reduced-motion', 'true');
  expect(await page.evaluate(() => document.getAnimations().length)).toBeGreaterThan(0);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'true');
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('Plain level is reduced motion too', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Plain' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'true');
});
