// MAP-09: a stored review sends packets hop by hop to dependents; health updates on arrival (T74).
import { test, expect, type Page } from '@playwright/test';

test.use({ viewport: { width: 1440, height: 900 } });

async function watchPackets(page: Page): Promise<void> {
  const canvas = page.getByTestId('scene-canvas');
  await expect(canvas).toHaveAttribute('data-ready', 'true');
  await page.evaluate(() => {
    const w = window as unknown as { maxPackets: number };
    w.maxPackets = 0;
    const c = document.querySelector('[data-testid="scene-canvas"]')!;
    new MutationObserver(() => { w.maxPackets = Math.max(w.maxPackets, Number(c.getAttribute('data-packets') ?? 0)); })
      .observe(c, { attributes: true, attributeFilter: ['data-packets'] });
  });
}

async function rateFirstCard(page: Page): Promise<void> {
  await expect(page.getByTestId('card-type')).toHaveText(/Recall|Predict the output/);
  await page.getByRole('button', { name: 'Show answer' }).click();
  await page.getByRole('button', { name: 'Good', exact: true }).click();
}

test('rating a card sends packets that release dependents hop by hop (MAP-09)', async ({ page }) => {
  await page.goto('/#/review/net-ipv4-addressing');
  await watchPackets(page);
  await rateFirstCard(page);
  const canvas = page.getByTestId('scene-canvas');
  await expect.poll(() => page.evaluate(() => (window as unknown as { maxPackets: number }).maxPackets)).toBeGreaterThan(0);
  await expect(canvas).toHaveAttribute('data-release-log', JSON.stringify([
    ['net-arp', 'net-cidr-subnet-masks'], ['net-default-gateway'], ['net-icmp-ping'],
  ]), { timeout: 6000 });
  await expect(canvas).toHaveAttribute('data-packets', '0');
});

test('held dependents keep their prior state until the packet arrives, in hop order (MAP-09)', async ({ page }) => {
  await page.goto('/#/grid');
  await expect(page.getByTestId('concept-row').first()).toBeVisible();
  // Record the order in which list rows lose their hold.
  await page.evaluate(() => {
    const w = window as unknown as { released: string[] };
    w.released = [];
    new MutationObserver((ms) => {
      for (const m of ms) {
        const el = m.target as HTMLElement;
        if (el.getAttribute('data-held') === 'false' && m.oldValue === 'true') w.released.push(el.dataset.id!);
      }
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-held'], attributeOldValue: true });
  });
  await page.goto('/#/review/net-ipv4-addressing');
  await rateFirstCard(page);
  await page.goto('/#/grid');
  await expect(page.locator('[data-testid="concept-row"][data-held="true"]').first()).toBeVisible();
  await expect(page.locator('[data-testid="concept-row"][data-held="true"]')).toHaveCount(0, { timeout: 6000 });
  const released = await page.evaluate(() => (window as unknown as { released: string[] }).released);
  expect(released.indexOf('net-arp')).toBeLessThan(released.indexOf('net-default-gateway'));
  expect(released.indexOf('net-default-gateway')).toBeLessThan(released.indexOf('net-icmp-ping'));
});

test('under reduced motion every state changes at once and no packet draws (MAP-09, A11Y-02)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/review/net-ipv4-addressing');
  await watchPackets(page);
  await rateFirstCard(page);
  const canvas = page.getByTestId('scene-canvas');
  await expect(canvas).toHaveAttribute('data-release-log', JSON.stringify([
    ['net-arp', 'net-cidr-subnet-masks', 'net-default-gateway', 'net-icmp-ping'],
  ]));
  await expect(page.locator('[data-testid="concept-row"][data-held="true"]')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { maxPackets: number }).maxPackets)).toBe(0);
});
