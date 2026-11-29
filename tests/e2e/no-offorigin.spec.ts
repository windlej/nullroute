import { test, expect, type Page } from '@playwright/test';

/** Records every request whose URL is not on the site's own origin (DAT-03, REF-05). */
function watchOffOrigin(page: Page, origin: string): string[] {
  const off: string[] = [];
  page.on('request', (req) => {
    const u = req.url();
    if (u.startsWith('data:') || u.startsWith('blob:') || u.startsWith('about:')) return;
    if (new URL(u).origin !== origin) off.push(u);
  });
  return off;
}

test('the check catches a page that requests another host', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await page.route('**/__offorigin-fixture', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<img src="https://example.invalid/pixel.png">' }));
  await page.route('https://example.invalid/**', (route) => route.abort());
  const off = watchOffOrigin(page, origin);
  await page.goto('/__offorigin-fixture');
  await page.waitForTimeout(200);
  expect(off).toEqual(['https://example.invalid/pixel.png']);
});

test('a card review makes no request to any other host', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const off = watchOffOrigin(page, origin);
  await page.goto('/#/review');
  await page.getByRole('button', { name: '4', exact: true }).click();
  await page.getByRole('button', { name: 'Show answer' }).click();
  await page.getByRole('button', { name: 'Good', exact: true }).click();
  await expect(page.getByTestId('card-type')).toHaveText('Predict the output');
  await page.waitForLoadState('networkidle');
  expect(off).toEqual([]);
});
