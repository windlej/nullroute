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

// MAP-09c, MAP-09d: a teach-back stored away from the scene plays when the Grid next shows.
test('a saved teach-back sends packets from its concept when the Grid opens (MAP-09c, MAP-09d)', async ({ page }) => {
  await page.goto('/#/grid');
  await watchPackets(page);
  await page.goto('/#/teachback/net-default-gateway');
  await page.getByLabel('Your explanation').fill('My own words about the concept.');
  await page.getByRole('button', { name: 'Show rubric' }).click();
  await page.getByLabel('Fixture key point one').check();
  await page.getByRole('button', { name: 'Save teach-back' }).click();
  await page.getByRole('link', { name: 'Open the Grid' }).click();
  const canvas = page.getByTestId('scene-canvas');
  await expect(canvas).toHaveAttribute('data-release-log', JSON.stringify([['net-icmp-ping']]), { timeout: 6000 });
  expect(await page.evaluate(() => (window as unknown as { maxPackets: number }).maxPackets)).toBeGreaterThan(0);
});

// MAP-09b: a completed lab sends packets from every concept it lists; each dependent goes on its shortest hop.
test('completing a lab sends packets from each of its concepts (MAP-09b)', async ({ page }) => {
  await page.goto('/#/grid');
  await watchPackets(page);
  await page.goto('/#/lab/lab-dead-air');
  const run = async (node: string, line: string) => {
    await page.getByTestId(`lab-tab-${node}`).click();
    await page.getByTestId('terminal-input').fill(line);
    await page.getByTestId('terminal-input').press('Enter');
  };
  await run('ws1', 'ip route');
  await run('gw', 'vtysh');
  await run('gw', 'show ip route');
  await page.getByTestId('question-choice-1').click();
  await run('ws1', 'ip route add default via 10.0.1.1');
  await expect(page.getByTestId('lab-complete')).toBeVisible();
  await page.getByTestId('lab-grid-link').click();
  // Lab concepts: net-default-gateway, net-arp, net-ipv4-addressing. Their dependents are one hop away.
  await expect(page.getByTestId('scene-canvas')).toHaveAttribute('data-release-log', JSON.stringify([['net-cidr-subnet-masks', 'net-icmp-ping']]), { timeout: 6000 });
});
