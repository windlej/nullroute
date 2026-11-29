// STY-09: status values flip in 3 steps at Static only, never under reduced motion (T75).
import { test, expect, type Page } from '@playwright/test';

async function watchStreak(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { flips: string[] };
    w.flips = [];
    const el = document.querySelector('[data-testid="readout"][data-id="streak"] .flip')!;
    new MutationObserver(() => w.flips.push(el.getAttribute('data-flip') ?? ''))
      .observe(el, { attributes: true, attributeFilter: ['data-flip'] });
  });
}
const flips = (page: Page) => page.evaluate(() => (window as unknown as { flips: string[] }).flips);

async function reviewOneThenGrid(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Review queue' }).click();
  await expect(page.getByTestId('card-type')).toHaveText(/Recall|Predict the output/);
  await page.getByRole('button', { name: 'Show answer' }).click();
  await page.getByRole('button', { name: 'Good', exact: true }).click();
  await expect(page.getByText(/Card 2 of/)).toBeVisible();
  await page.getByRole('link', { name: 'Grid' }).click();
}

const streak = (page: Page) => page.locator('[data-testid="readout"][data-id="streak"] b');

test('at Static a changed value passes through 3 flip steps, then settles (STY-09)', async ({ page }) => {
  await page.goto('/#/grid');
  await page.getByRole('button', { name: 'Static', exact: true }).click();
  await expect(streak(page)).toHaveText('0');
  await watchStreak(page);
  await reviewOneThenGrid(page);
  await expect(streak(page)).toHaveText('1');
  await expect.poll(() => flips(page)).toEqual(['1', '2', '3', '0']);
});

test('at Print the value changes at once with no flip (STY-09)', async ({ page }) => {
  await page.goto('/#/grid');
  await expect(streak(page)).toHaveText('0');
  await watchStreak(page);
  await reviewOneThenGrid(page);
  await expect(streak(page)).toHaveText('1');
  await page.waitForTimeout(1200);
  expect(await flips(page)).toEqual([]);
});

test('under reduced motion at Static the value changes at once (STY-09, STY-06c)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/grid');
  await page.getByRole('button', { name: 'Static', exact: true }).click();
  await expect(streak(page)).toHaveText('0');
  await watchStreak(page);
  await reviewOneThenGrid(page);
  await expect(streak(page)).toHaveText('1');
  await page.waitForTimeout(1200);
  expect(await flips(page)).toEqual([]);
});
