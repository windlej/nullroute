import { test, expect, type Page } from '@playwright/test';

interface ReviewRow { cardId: string; timestamp: number; rating: string; responseMs: number; confidence: number | null }

async function reviews(page: Page): Promise<ReviewRow[]> {
  return page.evaluate(() => new Promise<ReviewRow[]>((resolve, reject) => {
    const open = indexedDB.open('nullroute');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('reviews', 'readonly');
      const all = tx.objectStore('reviews').getAll();
      all.onsuccess = () => resolve(all.result as ReviewRow[]);
      all.onerror = () => reject(all.error);
    };
  }));
}

test('rates a recall, a predict-the-output, and a troubleshoot card (SRS-04, SRS-05)', async ({ page }) => {
  await page.goto('/#/review');
  await expect(page.getByRole('heading', { name: 'Review queue' })).toBeVisible();

  // Card 1: recall, with a confidence pick before the answer.
  await expect(page.getByTestId('card-type')).toHaveText('Recall');
  await expect(page.getByTestId('answer')).toHaveCount(0);
  await page.getByRole('button', { name: '3', exact: true }).click();
  await page.getByRole('button', { name: 'Show answer' }).click();
  await expect(page.getByTestId('answer')).toBeVisible();
  await page.getByRole('button', { name: 'Good', exact: true }).click();

  // Card 2: predict the output, no confidence.
  await expect(page.getByTestId('card-type')).toHaveText('Predict the output');
  await page.getByRole('button', { name: 'Show answer' }).click();
  await page.getByRole('button', { name: 'Easy', exact: true }).click();

  // Card 3: troubleshoot, steps one at a time in order.
  await expect(page.getByTestId('card-type')).toHaveText('Troubleshoot');
  await expect(page.getByTestId('step-prompt')).toHaveCount(1);
  await expect(page.getByTestId('step-prompt').first()).toContainText('step one');
  await expect(page.getByTestId('step-reveal')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Hard', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Show step' }).click();
  await expect(page.getByTestId('step-reveal')).toHaveCount(1);
  await expect(page.getByTestId('step-prompt')).toHaveCount(1);
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByTestId('step-prompt')).toHaveCount(2);
  await expect(page.getByTestId('step-prompt').nth(1)).toContainText('step two');
  await expect(page.getByRole('button', { name: 'Hard', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Show step' }).click();
  await expect(page.getByTestId('step-reveal')).toHaveCount(2);
  await page.getByRole('button', { name: 'Hard', exact: true }).click();

  await expect.poll(async () => (await reviews(page)).length).toBe(3);
  const rows = (await reviews(page)).sort((a, b) => a.timestamp - b.timestamp);
  expect(rows.map((r) => r.rating)).toEqual(['good', 'easy', 'hard']);
  expect(rows.map((r) => r.confidence)).toEqual([3, null, null]);
  for (const r of rows) {
    expect(typeof r.timestamp).toBe('number');
    expect(Number.isInteger(r.responseMs) && r.responseMs >= 0).toBe(true);
    expect(r.cardId).toMatch(/^card-net-arp-00[123]$/);
  }
});
