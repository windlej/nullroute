import { test, expect } from '@playwright/test';

test('#/labs lists Dead Air with stage, difficulty, and minutes and opens it (LAB-13a)', async ({ page }) => {
  await page.goto('/#/labs');
  const row = page.getByTestId('lab-row-lab-dead-air');
  await expect(row).toContainText('Dead Air');
  await expect(page.getByTestId('lab-stage-lab-dead-air')).toHaveText('1');
  await expect(page.getByTestId('lab-difficulty-lab-dead-air')).toHaveText('1');
  await expect(page.getByTestId('lab-minutes-lab-dead-air')).toContainText('20');
  await row.getByRole('link', { name: 'Dead Air' }).click();
  await expect(page).toHaveURL(/#\/lab\/lab-dead-air$/);
});

test('the nav links to the lab list (LAB-13a)', async ({ page }) => {
  await page.goto('/#/grid');
  await page.getByRole('navigation').getByRole('link', { name: 'Labs' }).click();
  await expect(page).toHaveURL(/#\/labs$/);
});

test('a concept page links to each lab that lists it (LAB-13b)', async ({ page }) => {
  await page.goto('/#/concept/net-default-gateway');
  const section = page.getByTestId('concept-labs');
  await expect(section.getByRole('link', { name: 'Dead Air' })).toHaveAttribute('href', '#/lab/lab-dead-air');
});

test('a concept that no lab lists shows no Labs section (LAB-13b)', async ({ page }) => {
  await page.goto('/#/concept/net-icmp-ping');
  await expect(page.getByTestId('why-it-matters')).toBeVisible();
  await expect(page.getByTestId('concept-labs')).toHaveCount(0);
});

test('the lab list and the Labs section have no axe violations (A11Y-01)', async ({ page }) => {
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  await page.goto('/#/labs');
  await expect(page.getByTestId('lab-row-lab-dead-air')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.goto('/#/concept/net-default-gateway');
  await expect(page.getByTestId('concept-labs')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
