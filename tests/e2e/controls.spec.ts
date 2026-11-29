// STY-07: every control is token-styled, with no browser-default appearance (T69).
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const INK = 'rgb(21, 19, 15)';
const COBALT = 'rgb(42, 59, 255)';
const DEFAULT_FILLS = ['rgb(239, 239, 239)', 'rgb(240, 240, 240)', 'rgb(233, 233, 237)'];
const DEFAULT_LINK = 'rgb(0, 0, 238)';
const VIEWS = ['#/grid', '#/review', '#/settings', '#/labs', '#/outages', '#/dashboard'];

interface Probe { inWindow: boolean; tag: string; type: string; appearance: string; borderTop: string; borderColor: string; font: string; bg: string; color: string; text: string }

async function probe(page: Page): Promise<Probe[]> {
  return page.evaluate(() => {
    const els = [...document.querySelectorAll<HTMLElement>('button, select, input, textarea, a, table')]
      .filter((e) => e.getClientRects().length > 0 && !e.closest('.sr-only'));
    return els.map((e) => {
      const s = getComputedStyle(e);
      return {
        inWindow: (() => { const b = e.closest('.window-body'); return !!b && getComputedStyle(b).paddingTop === '0px'; })(), tag: e.tagName.toLowerCase(), type: (e as HTMLInputElement).type ?? '', appearance: s.appearance,
        borderTop: s.borderTopWidth, borderColor: s.borderTopColor, font: s.fontFamily, bg: s.backgroundColor, color: s.color,
        text: (e.textContent ?? '').trim().slice(0, 30),
      };
    });
  });
}

for (const view of VIEWS) {
  test(`controls on ${view} use tokens, not browser defaults (STY-07)`, async ({ page }) => {
    await page.goto(`/${view}`);
    await expect(page.locator('h1')).toBeVisible();
    await page.waitForTimeout(400);
    const all = await probe(page);
    expect(all.length).toBeGreaterThan(0);
    for (const p of all) {
      const where = `${view} ${p.tag}[${p.type}] "${p.text}"`;
      expect(p.font, where).toMatch(/NR Pixel Display|Archivo|JetBrains Mono/);
      if (p.tag === 'a') {
        expect(p.color, where).not.toBe(DEFAULT_LINK);
        continue;
      }
      if (p.tag === 'input' && p.type === 'range') { expect(p.appearance, where).toBe('none'); continue; }
      // A table flush with a window body (no padding) uses the window's 2 px outline as its own.
      if (p.tag === 'table' && p.inWindow) { expect(p.font, where).toMatch(/Archivo/); continue; }
      expect(p.borderTop, where).toBe('2px');
      expect(p.borderColor, where).toBe(INK);
      if (p.tag === 'button' || p.tag === 'select' || p.tag === 'input' || p.tag === 'textarea') {
        expect(p.appearance, where).toBe('none');
        expect(DEFAULT_FILLS, where).not.toContain(p.bg);
      }
    }
    await page.screenshot({ path: `test-results/design/controls-${view.replace(/[#/]/g, '')}.png`, fullPage: true });
  });
}

test('focus rings are cobalt (STY-07)', async ({ page }) => {
  await page.goto('/#/settings');
  await expect(page.locator('h1')).toBeVisible();
  const b = page.locator('button').first();
  await b.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineColor);
  expect(outline).toBe(COBALT);
});

test('the settings view has no axe violations with styled controls (STY-07)', async ({ page }) => {
  await page.goto('/#/settings');
  await expect(page.locator('h1')).toBeVisible();
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});
