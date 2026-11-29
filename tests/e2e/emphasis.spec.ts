import { test, expect } from '@playwright/test';
import { EMPHASIS_ORDER, markScale } from '../../src/scene/health.ts';

test('the six emphasis states rise in the VOX-07 order, healthy as an outline only and still', async ({ page }) => {
  expect(EMPHASIS_ORDER).toEqual(['healthy', 'locked', 'unseen', 'aging', 'down', 'outage']);
  // scene mark size rises in the same order
  const scales = (['healthy', 'locked', 'unseen', 'aging', 'down'] as const).map(markScale);
  expect([...scales].sort((a, b) => a - b)).toEqual(scales);

  await page.goto('/#/settings');
  await expect(page.locator('h1')).toBeVisible();
  await page.evaluate((order) => {
    const host = document.createElement('div');
    host.id = 'emphasis-swatches';
    order.forEach((name, i) => {
      const s = document.createElement('span');
      s.className = `emph emph-${i}`;
      s.textContent = name;
      host.appendChild(s);
    });
    document.querySelector('main')!.appendChild(host);
  }, [...EMPHASIS_ORDER]);
  await page.locator('#emphasis-swatches').screenshot({ path: 'test-results/emphasis.png' });

  const styles = await page.locator('#emphasis-swatches .emph').evaluateAll((els) => els.map((e) => {
    const c = getComputedStyle(e);
    return { width: parseFloat(c.borderTopWidth), font: parseFloat(c.fontSize), bg: c.backgroundColor, shadow: c.boxShadow, anim: c.animationName };
  }));
  // Weight never falls from one state to the next.
  for (let i = 1; i < styles.length; i++) {
    expect(styles[i]!.width).toBeGreaterThanOrEqual(styles[i - 1]!.width);
    expect(styles[i]!.font).toBeGreaterThanOrEqual(styles[i - 1]!.font);
  }
  expect(styles[5]!.font).toBeGreaterThan(styles[0]!.font);
  // Healthy: outline only (no fill) and still.
  expect(styles[0]!.bg).toBe('rgba(0, 0, 0, 0)');
  expect(styles[0]!.anim).toBe('none');
  // Fill appears from locked up; only the outage state carries a hard shadow.
  for (const s of styles.slice(1)) expect(s.bg).not.toBe('rgba(0, 0, 0, 0)');
  expect(styles.slice(0, 5).every((s) => s.shadow === 'none')).toBe(true);
  expect(styles[5]!.shadow).not.toBe('none');
});
