import { test, expect, type Page } from '@playwright/test';

async function run(page: Page, node: string, line: string) {
  await page.getByTestId(`lab-tab-${node}`).click();
  const input = page.getByTestId('terminal-input');
  await input.fill(line);
  await input.press('Enter');
}

async function open(page: Page) {
  await page.goto('/#/settings');
  await page.goto('/#/lab/lab-dead-air');
  await expect(page.getByTestId('terminal-input')).toBeVisible();
}

test('ping animates hops in 2D and 3D (LAB-07, LAB-08)', async ({ page }) => {
  await open(page);
  await expect(page.getByTestId('lab-scene')).toHaveAttribute('data-ready', 'true');
  await run(page, 'ws1', 'ip route add default via 10.0.1.1');
  await run(page, 'ws1', 'ping -c 1 10.0.2.20');
  // Collect the active hop in the 2D view while the animation runs.
  const seen = await page.evaluate(() => new Promise<string[]>((resolve) => {
    const el = document.querySelector('[data-testid="topology-2d"]')!;
    const hops: string[] = [];
    const read = () => { const h = el.getAttribute('data-hop') ?? ''; if (h && hops[hops.length - 1] !== h) hops.push(h); };
    const t = setInterval(() => { read(); if (el.getAttribute('data-playing') === 'false' && hops.length) { clearInterval(t); resolve(hops); } }, 50);
    setTimeout(() => { clearInterval(t); resolve(hops); }, 15000);
  }));
  expect(seen).toContain('ws1>sw1');
  expect(seen).toContain('gw>sw2');
  expect(seen.some((h) => h.endsWith('>fs1'))).toBe(true);
  const scene = page.getByTestId('lab-scene');
  await expect(scene).toHaveAttribute('data-playing', 'false');
  expect(Number(await scene.getAttribute('data-hop-steps'))).toBeGreaterThanOrEqual(seen.length);
  await expect(page.getByTestId('topology-2d')).toHaveAttribute('data-hop', '');
});

test('with reduced motion, nothing animates and the static trace list shows the hops (A11Y-02)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await run(page, 'ws1', 'ip route add default via 10.0.1.1');
  await run(page, 'ws1', 'ping -c 1 10.0.2.20');
  await expect(page.getByTestId('trace-row').first()).toBeVisible();
  const rows = await page.getByTestId('trace-row').allTextContents();
  expect(rows.some((r) => r.includes('ICMP') && r.includes('ws1') && r.includes('sw1'))).toBe(true);
  await expect(page.getByTestId('topology-2d')).toHaveAttribute('data-playing', 'false');
  await expect(page.getByTestId('topology-2d')).toHaveAttribute('data-hop', '');
  await expect(page.getByTestId('lab-scene')).toHaveAttribute('data-hop-steps', '0');
});

test('a dropped packet shows the node and the reason in the trace list (LAB-08)', async ({ page }) => {
  await open(page);
  await run(page, 'ws1', 'ping -c 1 10.0.2.20');
  await expect(page.getByTestId('trace-row').filter({ hasText: 'ws1' }).filter({ hasText: 'No route' })).toHaveCount(1);
  await expect(page.getByTestId('topology-2d').locator('[data-dropped="true"]')).toHaveCount(1);
});

test('the trace list is reachable and readable by keyboard alone (A11Y-01)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await run(page, 'ws1', 'ip route add default via 10.0.1.1');
  await run(page, 'ws1', 'ping -c 1 10.0.2.20');
  const list = page.getByTestId('trace-list');
  let focused = false;
  for (let i = 0; i < 60 && !focused; i++) {
    await page.keyboard.press('Tab');
    focused = await list.evaluate((el) => el === document.activeElement);
  }
  expect(focused).toBe(true);
  await expect(list).toHaveAccessibleName(/./);
  // Rows are plain text in reading order.
  const text = await list.innerText();
  expect(text.indexOf('ws1')).toBeLessThan(text.indexOf('fs1'));
});

test('the lab page with a trace has no axe violations (A11Y-01)', async ({ page }) => {
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await run(page, 'ws1', 'ping -c 1 10.0.2.20');
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});
