// STY-08: panels are retro window frames; collapse works by mouse and keyboard (T70).
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const INK = 'rgb(21, 19, 15)';

for (const view of ['#/grid', '#/settings', '#/dashboard', '#/labs', '#/outages', '#/review']) {
  test(`every panel on ${view} is a window frame (STY-08)`, async ({ page }) => {
    await page.goto(`/${view}`);
    await expect(page.locator('h1')).toBeVisible();
    const windows = page.locator('.window');
    await expect(windows.first()).toBeVisible();
    expect(await page.locator('.panel:not(.window):not([role="alert"])').count()).toBe(0);
    for (const w of await windows.all()) {
      const s = await w.evaluate((e) => { const c = getComputedStyle(e); return { b: c.borderTopWidth, col: c.borderTopColor, sh: c.boxShadow }; });
      expect(s.b).toBe('2px');
      expect(s.col).toBe(INK);
      expect(s.sh).toContain('4px 4px 0px');
      const bar = w.locator(':scope > .titlebar');
      await expect(bar.locator('.wtitle')).not.toBeEmpty();
      await expect(bar.locator('.wbtn')).toHaveCount(3);
      await expect(bar.locator('button.wbtn')).toHaveCount(1);
    }
  });
}

test('at Plain, windows drop the hard shadow and keep the outline (STY-08, STY-01)', async ({ page }) => {
  await page.goto('/#/settings');
  await page.getByRole('button', { name: 'Plain', exact: true }).click();
  const s = await page.locator('.window').first().evaluate((e) => getComputedStyle(e).boxShadow);
  expect(s).toBe('none');
  expect(await page.locator('.window').first().evaluate((e) => getComputedStyle(e).borderTopWidth)).toBe('2px');
});

test('the collapse button toggles the body and aria-expanded by mouse and keyboard (STY-08, A11Y-01)', async ({ page }) => {
  await page.goto('/#/dashboard');
  const w = page.locator('.window').first();
  const btn = w.locator('button.wbtn');
  const body = w.locator(':scope > .window-body');
  await expect(btn).toHaveAttribute('aria-expanded', 'true');
  await expect(btn).toHaveAccessibleName(/Collapse/);
  await btn.click();
  await expect(btn).toHaveAttribute('aria-expanded', 'false');
  await expect(body).toBeHidden();
  await btn.focus();
  await page.keyboard.press('Enter');
  await expect(btn).toHaveAttribute('aria-expanded', 'true');
  await expect(body).toBeVisible();
  await page.keyboard.press('Space');
  await expect(body).toBeHidden();
});

test('window frames pass axe (STY-08)', async ({ page }) => {
  await page.goto('/#/dashboard');
  await expect(page.locator('.window').first()).toBeVisible();
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});
