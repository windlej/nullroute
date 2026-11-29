import { test, expect } from '@playwright/test';

test('the References panel groups by role and merges platform view entries (REF-03a, REF-03c, REF-03d)', async ({ page }) => {
  await page.goto('/#/concept/net-default-gateway');
  const panel = page.getByTestId('references-panel');
  await expect(panel).toBeVisible();
  expect(await panel.getByTestId('reference-group').allTextContents()).toEqual(['Primary', 'Reference']);
  const entries = panel.getByTestId('reference-entry');
  await expect(entries).toHaveCount(3);

  // Primary: the concept entry, then the FRR view entry tagged frr.
  const frr = entries.filter({ has: page.getByTestId('reference-platform') });
  await expect(frr).toHaveCount(1);
  await expect(frr.getByTestId('reference-platform')).toHaveText('frr');
  await expect(frr.getByTestId('reference-type')).toHaveText('vendor');
  await expect(frr).toContainText('Placeholder FRR documentation page');

  // The RFC entry carries a type badge, a section, and a verified date.
  const rfc = entries.filter({ hasText: 'Placeholder RFC entry' });
  await expect(rfc.getByTestId('reference-type')).toHaveText('rfc');
  await expect(rfc.getByTestId('reference-section')).toContainText('3.3.1');
  await expect(rfc.getByTestId('reference-verified')).toContainText('2026-11-27');

  // A concept entry without a section shows none.
  const plain = entries.filter({ hasText: 'Placeholder reference for net-default-gateway' });
  await expect(plain.getByTestId('reference-section')).toHaveCount(0);

  for (const link of await panel.getByRole('link').all()) {
    await expect(link).toHaveAttribute('target', '_blank');
    const rel = (await link.getAttribute('rel')) ?? '';
    expect(rel).toContain('noopener');
    expect(rel).toContain('noreferrer');
  }
});

test('a Source link appears only after the answer is revealed, including one for a platform view reference (REF-04b)', async ({ page }) => {
  await page.goto('/#/review/net-default-gateway');
  await page.reload();
  // Card 1 is a recall card with ref ref-net-default-gateway.
  await expect(page.getByTestId('source-link')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show answer' }).click();
  const src = page.getByTestId('source-link');
  await expect(src).toContainText('Placeholder reference for net-default-gateway');
  await expect(src.getByRole('link')).toHaveAttribute('rel', /noopener/);
  await page.getByRole('button', { name: 'Good', exact: true }).click();

  // Card 2 is the FRR predict card, whose ref points at the platform view entry.
  await expect(page.getByTestId('card-type')).toHaveText('Predict the output');
  await expect(page.getByTestId('source-link')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show answer' }).click();
  await expect(page.getByTestId('source-link')).toContainText('Placeholder FRR documentation page');
  await expect(page.getByTestId('source-link').getByTestId('reference-platform').or(page.getByTestId('source-link').locator('.tag'))).toHaveText('frr');
});

test('page load makes no request to a documentation site (REF-05, DAT-03)', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const off: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('data:') && new URL(r.url()).origin !== origin) off.push(r.url()); });
  await page.goto('/#/concept/net-default-gateway');
  await expect(page.getByTestId('references-panel')).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(off).toEqual([]);
});
