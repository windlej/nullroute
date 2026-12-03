import { test, expect } from '@playwright/test';

interface Row { conceptId: string; timestamp: number; text: string; keyPointHits: number[]; misconceptionHits: number[]; score: number }

const rows = (page: import('@playwright/test').Page) => page.evaluate(() => new Promise<Row[]>((resolve) => {
  const open = indexedDB.open('nullroute');
  open.onsuccess = () => {
    const req = open.result.transaction('teachbacks', 'readonly').objectStore('teachbacks').getAll();
    req.onsuccess = () => resolve(req.result as Row[]);
  };
}));

test('the rubric stays hidden until an explanation is entered, then the entry is stored (SCR-03)', async ({ page }) => {
  await page.goto('/#/concept/net-default-gateway');
  await page.getByRole('link', { name: 'Teach back' }).click();
  await expect(page.getByRole('heading', { name: /Teach back/ })).toBeVisible();

  await expect(page.getByTestId('rubric')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Show rubric' })).toBeDisabled();
  await page.getByLabel('Your explanation').fill('My own words about the concept.');
  await expect(page.getByTestId('rubric')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show rubric' }).click();
  await expect(page.getByTestId('rubric')).toBeVisible();

  await page.getByLabel('Fixture key point one').check();
  await page.getByLabel('Fixture misconception').check();
  await page.getByRole('button', { name: 'Save teach-back' }).click();
  // SCR-10a: hits over total, misconceptions ticked, score to 2 decimals.
  await expect(page.getByTestId('teachback-hits')).toHaveText('1 / 2');
  await expect(page.getByTestId('teachback-misses')).toHaveText('1');
  await expect(page.getByTestId('teachback-score')).toHaveText('0.40');

  await expect.poll(async () => (await rows(page)).length).toBe(1);
  const [row] = await rows(page);
  expect(row).toMatchObject({ conceptId: 'net-default-gateway', text: 'My own words about the concept.', keyPointHits: [0], misconceptionHits: [0], score: 0.4 });
  expect(typeof row!.timestamp).toBe('number');
});

test('a ticked misconception marks the concept in the list and the scene until a clean teach-back (SCR-10b)', async ({ page }) => {
  const save = async (miss: boolean) => {
    await page.goto('/#/teachback/net-default-gateway');
    await page.getByLabel('Your explanation').fill('My own words about the concept.');
    await page.getByRole('button', { name: 'Show rubric' }).click();
    await page.getByLabel('Fixture key point one').check();
    await page.getByLabel('Fixture key point two').check();
    if (miss) await page.getByLabel('Fixture misconception').check();
    await page.getByRole('button', { name: 'Save teach-back' }).click();
    await expect(page.getByTestId('teachback-score')).toBeVisible();
  };
  await save(true);
  await page.getByRole('link', { name: 'Open the Grid' }).click();
  const row = page.locator('[data-testid="concept-row"][data-id="net-default-gateway"]');
  await expect(row.getByTestId('misconception')).toHaveText('MISCONCEPTION');
  await expect(page.getByTestId('scene-canvas')).toHaveAttribute('data-misconceptions', 'net-default-gateway');
  await save(false);
  await page.goto('/#/grid');
  await expect(row).toBeVisible();
  await expect(row.getByTestId('misconception')).toHaveCount(0);
});
