// MAP-08: hover or focus highlights prerequisites and dependents and dims the rest, in 3 steps (T72).
import { test, expect, type Page } from '@playwright/test';

async function recordDim(page: Page, id: string): Promise<void> {
  await page.evaluate((rid) => {
    const w = window as unknown as { dimLog: string[] };
    w.dimLog = [];
    const row = document.querySelector(`[data-testid="concept-row"][data-id="${rid}"]`)!;
    new MutationObserver(() => w.dimLog.push(row.getAttribute('data-dim')!)).observe(row, { attributes: true, attributeFilter: ['data-dim'] });
  }, id);
}
const dimLog = (page: Page) => page.evaluate(() => (window as unknown as { dimLog: string[] }).dimLog);

test('focusing a concept marks its prerequisites and dependents and dims the rest, in list and scene (MAP-08)', async ({ page }) => {
  await page.goto('/#/grid');
  const canvas = page.getByTestId('scene-canvas');
  await expect(canvas).toHaveAttribute('data-ready', 'true');
  await recordDim(page, 'net-cidr-subnet-masks');
  await page.locator('[data-id="net-arp"]').focus();
  const row = (id: string) => page.locator(`[data-testid="concept-row"][data-id="${id}"]`);
  await expect(row('net-arp')).toHaveAttribute('data-rel', 'focus');
  await expect(row('net-ipv4-addressing')).toHaveAttribute('data-rel', 'prereq');
  await expect(row('net-default-gateway')).toHaveAttribute('data-rel', 'dependent');
  await expect(row('net-icmp-ping')).toHaveAttribute('data-rel', 'dependent');
  await expect(row('net-cidr-subnet-masks')).toHaveAttribute('data-rel', 'other');
  await expect(row('net-ipv4-addressing').getByTestId('rel-tag')).toHaveText('Prerequisite');
  await expect(row('net-cidr-subnet-masks')).toHaveAttribute('data-dim', '3');
  await expect(row('net-default-gateway')).toHaveAttribute('data-dim', '0');
  await expect(canvas).toHaveAttribute('data-focus', 'net-arp');
  const dims = JSON.parse((await canvas.getAttribute('data-dim'))!) as Record<string, number>;
  expect(dims).toEqual({ 'net-arp': 0, 'net-cidr-subnet-masks': 3, 'net-default-gateway': 0, 'net-icmp-ping': 0, 'net-ipv4-addressing': 0 });
  // Three distinct steps, never a jump.
  expect(await dimLog(page)).toEqual(['1', '2', '3']);

  await page.locator('[data-id="net-arp"]').blur();
  await expect(row('net-cidr-subnet-masks')).toHaveAttribute('data-dim', '0');
  await expect(canvas).toHaveAttribute('data-focus', '');
});

test('hovering a node in the scene highlights the same set (MAP-08)', async ({ page }) => {
  await page.goto('/#/grid');
  const canvas = page.getByTestId('scene-canvas');
  await expect(canvas).toHaveAttribute('data-ready', 'true');
  await expect(canvas).toHaveAttribute('data-positions', /net-default-gateway/);
  const pos = JSON.parse((await canvas.getAttribute('data-positions'))!) as Record<string, [number, number]>;
  const [x, y] = pos['net-default-gateway']!;
  await page.mouse.move(x, y);
  await expect(canvas).toHaveAttribute('data-focus', 'net-default-gateway');
  await expect(page.locator('[data-testid="concept-row"][data-id="net-icmp-ping"]')).toHaveAttribute('data-rel', 'dependent');
  await expect(page.locator('[data-testid="concept-row"][data-id="net-arp"]')).toHaveAttribute('data-rel', 'prereq');
  await page.mouse.move(700, 712);
  await expect(canvas).toHaveAttribute('data-focus', '');
});

test('under reduced motion the dim level jumps to its end with no intermediate step (MAP-08, A11Y-02)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/grid');
  await expect(page.getByTestId('concept-row').first()).toBeVisible();
  await recordDim(page, 'net-cidr-subnet-masks');
  await page.locator('[data-id="net-arp"]').focus();
  await expect(page.locator('[data-id="net-cidr-subnet-masks"]')).toHaveAttribute('data-dim', '3');
  expect(await dimLog(page)).toEqual(['3']);
});
