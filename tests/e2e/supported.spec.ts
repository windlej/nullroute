import { test, expect } from '@playwright/test';

test('#/help/supported lists the simulated commands and the pinned versions (LAB-14, LAB-02)', async ({ page }) => {
  await page.goto('/#/help/supported');
  const linux = page.getByTestId('supported-linux');
  await expect(linux).toContainText('ip route');
  await expect(page.getByTestId('supported-frr')).toContainText('show ip route');
  await expect(page.getByTestId('supported-versions')).toContainText('PLACEHOLDER-frr-version');
  await expect(page.getByTestId('supported-status')).toContainText('unverified');
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations).toEqual([]);
});
