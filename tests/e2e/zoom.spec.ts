import { test, expect } from '@playwright/test';

const rowTitles = (page: import('@playwright/test').Page) => page.getByTestId('concept-title').allTextContents();

test('selecting in either view selects in both (MAP-03, A11Y-01)', async ({ page }) => {
  await page.goto('/#/grid');
  const canvas = page.getByTestId('scene-canvas');
  await expect(canvas).toHaveAttribute('data-ready', 'true');
  await expect(canvas).toHaveAttribute('data-positions', /.+/);

  // 2D to 3D
  await page.locator('[data-id="net-arp"]').click();
  await expect(canvas).toHaveAttribute('data-selected', 'net-arp');

  // 3D to 2D: click the canvas where net-default-gateway is drawn
  const pos = JSON.parse((await canvas.getAttribute('data-positions'))!) as Record<string, [number, number]>;
  const [x, y] = pos['net-default-gateway']!;
  await canvas.click({ position: { x, y } });
  await expect(canvas).toHaveAttribute('data-selected', 'net-default-gateway');
  await expect(page.locator('[data-testid="concept-row"][aria-selected="true"]')).toContainText('net-default-gateway');
});

test('all three zoom levels are reachable by keyboard and show the expected node sets', async ({ page }) => {
  await page.goto('/#/grid');
  const canvas = page.getByTestId('scene-canvas');
  await expect(canvas).toHaveAttribute('data-ready', 'true');
  await expect(page.getByTestId('shown-count')).toHaveText('5 concepts shown');

  const level = (name: string) => page.getByRole('button', { name, exact: true });
  // Keyboard: focus the control, press Enter.
  await level('One domain').focus();
  await page.keyboard.press('Enter');
  await expect(level('One domain')).toHaveAttribute('aria-pressed', 'true');
  const select = page.locator('.zoom-control select');
  await expect(select).toBeEnabled();
  await select.focus();
  await expect(select).toBeFocused();
  await select.selectOption('routing'); // a native select, operable by keyboard
  await expect(page.getByTestId('shown-count')).toHaveText('2 concepts shown');
  expect((await rowTitles(page)).sort()).toEqual(['Fixture net-default-gateway', 'Fixture net-icmp-ping']);
  await expect(canvas).toHaveAttribute('data-visible', 'net-default-gateway,net-icmp-ping');

  await select.selectOption('addressing');
  await expect(page.getByTestId('shown-count')).toHaveText('3 concepts shown');

  // One concept: the selected concept and its direct neighbors.
  await page.locator('[data-id="net-default-gateway"]').count();
  await level('All domains').focus();
  await page.keyboard.press('Enter');
  await page.locator('[data-id="net-default-gateway"]').click();
  await level('One concept').focus();
  await page.keyboard.press('Enter');
  expect((await rowTitles(page)).sort()).toEqual(['Fixture net-arp', 'Fixture net-cidr-subnet-masks', 'Fixture net-default-gateway', 'Fixture net-icmp-ping']);
  await expect(canvas).toHaveAttribute('data-visible', 'net-arp,net-cidr-subnet-masks,net-default-gateway,net-icmp-ping');
});
