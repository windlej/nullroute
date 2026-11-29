import { test, expect, type Page } from '@playwright/test';

async function labRuns(page: Page): Promise<{ labId: string; hintsUsed: number; resets: number }[]> {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open('nullroute');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const req = open.result.transaction('labRuns', 'readonly').objectStore('labRuns').getAll();
      req.onsuccess = () => resolve(req.result);
    };
  }));
}

async function run(page: Page, node: string, line: string) {
  await page.getByTestId(`lab-tab-${node}`).click();
  const input = page.getByTestId('terminal-input');
  await input.fill(line);
  await input.press('Enter');
}

const met = (page: Page, id: string) => page.getByTestId(`objective-${id}`);

async function solve(page: Page) {
  await run(page, 'ws1', 'ip route');
  await run(page, 'gw', 'vtysh');
  await run(page, 'gw', 'show ip route');
  await page.getByTestId('question-choice-1').click();
  await expect(met(page, 'o4')).toHaveAttribute('data-met', 'false');
  await run(page, 'ws1', 'ip route add default via 10.0.1.1');
}

test.beforeEach(async ({ page }) => {
  await page.goto('/#/settings');
  await page.goto('/#/lab/lab-dead-air');
  await expect(page.getByTestId('terminal-input')).toBeVisible();
});

test('completing Dead Air by typing commands in two terminals (LAB-04)', async ({ page }) => {
  await expect(page.getByTestId('lab-complete')).toHaveCount(0);
  await solve(page);
  for (const id of ['o1', 'o2', 'o3', 'o4']) await expect(met(page, id)).toHaveAttribute('data-met', 'true');
  await expect(page.getByTestId('lab-complete')).toBeVisible();
  const runs = await labRuns(page);
  expect(runs).toHaveLength(1);
  expect(runs[0]).toMatchObject({ labId: 'lab-dead-air', hintsUsed: 0, resets: 0 });
});

test('the terminal shows the prompt, output, and the vtysh prompt', async ({ page }) => {
  await run(page, 'gw', 'vtysh');
  await expect(page.getByTestId('terminal-prompt')).toContainText('gw1#');
  await run(page, 'gw', 'show ip route');
  await expect(page.getByTestId('terminal-output')).toContainText('C>* 10.0.1.0/24 is directly connected, eth0');
  await run(page, 'ws1', 'ping -c 1 10.0.2.20');
  await expect(page.getByTestId('terminal-output')).toContainText('Network is unreachable');
});

test('typing an objective text into the terminal leaves it unmet (LAB-03)', async ({ page }) => {
  await run(page, 'ws1', 'ws1 can reach fs1');
  await expect(met(page, 'o4')).toHaveAttribute('data-met', 'false');
});

test('hints reveal in order, cost the score, and never block completion (LAB-05a, LAB-05c)', async ({ page }) => {
  const reveal = page.getByTestId('hint-reveal');
  await expect(page.getByTestId('hint-text')).toHaveCount(0);
  for (const n of [1, 2, 3]) {
    await reveal.click();
    await expect(page.getByTestId('hint-text')).toHaveCount(n);
  }
  expect(await page.getByTestId('hint-text').allTextContents()).toEqual([
    expect.stringContaining('one'), expect.stringContaining('two'), expect.stringContaining('three'),
  ]);
  await expect(reveal).toBeDisabled();
  await solve(page);
  await expect(page.getByTestId('lab-complete')).toBeVisible();
  expect((await labRuns(page))[0]).toMatchObject({ hintsUsed: 3 });
});

test('reset restores the starting state (LAB-04)', async ({ page }) => {
  await run(page, 'ws1', 'ip route add default via 10.0.1.1');
  await run(page, 'ws1', 'ip route');
  await expect(page.getByTestId('terminal-output')).toContainText('default via 10.0.1.1');
  await page.getByTestId('lab-reset').click();
  await expect(page.getByTestId('terminal-output')).not.toContainText('default via');
  await run(page, 'ws1', 'ip route');
  await expect(page.getByTestId('terminal-output')).toContainText('10.0.1.0/24 dev eth0');
  await expect(page.getByTestId('terminal-output')).not.toContainText('default via');
  await expect(met(page, 'o1')).toHaveAttribute('data-met', 'true');
});

test('the lab page shows its references grouped by role (REF-03b)', async ({ page }) => {
  const panel = page.getByTestId('references-panel');
  await expect(panel).toBeVisible();
  expect(await panel.getByTestId('reference-group').allTextContents()).toEqual(['Reference']);
  await expect(panel.getByTestId('reference-entry')).toHaveCount(1);
});

test('the lab page has no axe violations (A11Y-01)', async ({ page }) => {
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});
