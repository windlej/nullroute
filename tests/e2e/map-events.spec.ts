// MAP-13, A11Y-05: map events show state-change stamps, CLEARED stickers, arrival rings, and a line of facts.
import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { newCardState, reviewCard } from '../../src/core/srs/fsrs.ts';
import { fixedClock } from '../../src/core/srs/clock.ts';
import type { Bundle } from '../../src/core/schema/index.ts';

test.use({ viewport: { width: 1440, height: 900 } });

const bundle = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../public/content.json'), 'utf8')) as Bundle;
const DAY = 86_400_000;

function seedCards(conceptId: string, ageDays: number, rating: 'good' | 'easy' = 'good') {
  const t = Date.now() - ageDays * DAY;
  return bundle.cards.filter((c) => c.concept === conceptId).map((c) => ({
    cardId: c.id, ...reviewCard(newCardState(t), rating, fixedClock(t)).state, suspended: false, buriedUntil: null,
  }));
}

async function seed(page: Page, rows: object[]): Promise<void> {
  await page.goto('/#/settings');
  await expect(page.locator('h1')).toBeVisible();
  await page.waitForTimeout(300);
  await page.evaluate((cards) => new Promise<void>((resolve) => {
    const open = indexedDB.open('nullroute');
    open.onsuccess = () => {
      const tx = open.result.transaction('cards', 'readwrite');
      for (const c of cards) tx.objectStore('cards').put(c);
      tx.oncomplete = () => resolve();
    };
  }), rows);
}

/** Rates card `n` (1-based) Good, whatever its type. */
async function rateGood(page: Page, n = 1): Promise<void> {
  await expect(page.locator('.review-window .meta')).toContainText(`Card ${n} of`);
  const type = await page.getByTestId('card-type').textContent();
  if (type === 'Troubleshoot') {
    while (await page.getByRole('button', { name: 'Good', exact: true }).count() === 0) {
      if (await page.getByRole('button', { name: 'Show step' }).count()) await page.getByRole('button', { name: 'Show step' }).click();
      else await page.getByRole('button', { name: 'Next step' }).click();
    }
  } else {
    await page.getByRole('button', { name: 'Show answer' }).click();
  }
  await page.getByRole('button', { name: 'Good', exact: true }).click();
}

/** Accumulates every value a canvas data attribute takes. */
async function record(page: Page, attr: string): Promise<void> {
  await expect(page.getByTestId('scene-canvas')).toHaveAttribute('data-ready', 'true');
  await page.evaluate((a) => {
    const w = window as unknown as Record<string, string[]>;
    w[a] = [];
    const c = document.querySelector('[data-testid="scene-canvas"]')!;
    new MutationObserver(() => { const v = c.getAttribute(a); if (v) w[a]!.push(v); }).observe(c, { attributes: true, attributeFilter: [a] });
  }, attr);
}
const seen = (page: Page, attr: string) => page.evaluate((a) => (window as unknown as Record<string, string[]>)[a] ?? [], attr);

test('a teach-back that changes a state stamps old state, new state, and the M change in the list and the scene (MAP-13a)', async ({ page }) => {
  await page.goto('/#/teachback/net-default-gateway');
  await page.getByLabel('Your explanation').fill('My own words about the concept.');
  await page.getByRole('button', { name: 'Show rubric' }).click();
  await page.getByLabel('Fixture key point one').check();
  await page.getByLabel('Fixture key point two').check();
  await page.getByRole('button', { name: 'Save teach-back' }).click();
  await page.getByRole('link', { name: 'Open the Grid' }).click();
  // Never reviewed: Locked behind its unseen prerequisites, then seen with only T = 1, so M = 0.2 and Down.
  const row = page.locator('[data-testid="concept-row"][data-id="net-default-gateway"]');
  await expect(row.getByTestId('stamp')).toHaveText('Locked > Down +0.20');
  await expect(page.getByTestId('scene-canvas')).toHaveAttribute('data-stamps', 'net-default-gateway');
  await expect(page.locator('.scene-stamp[data-node="net-default-gateway"]')).toHaveText('Locked > Down +0.20');
  // Leaving the view clears the stamp.
  await page.goto('/#/labs');
  await page.goto('/#/grid');
  await expect(row).toBeVisible();
  await expect(row.getByTestId('stamp')).toHaveCount(0);
});

test('reviewing the weak end clears the outage and shows CLEARED with its time open (MAP-13b)', async ({ page }) => {
  await seed(page, [...seedCards('net-ipv4-addressing', 0, 'easy'), ...seedCards('net-arp', 40)]);
  await page.goto('/#/grid');
  await expect(page.locator('.mini-outages li').first()).toBeVisible();
  await page.goto('/#/review/net-arp');
  await record(page, 'data-cleared');
  // The sticker stays until the next event, so collect every sticker text that appears.
  await page.evaluate(() => {
    const w = window as unknown as { stickers: string[] };
    w.stickers = [];
    new MutationObserver(() => {
      for (const el of document.querySelectorAll('.cleared-sticker')) w.stickers.push(el.textContent ?? '');
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  for (let i = 1; i <= 3; i++) await rateGood(page, i);
  await expect.poll(() => seen(page, 'data-cleared')).toContain('link:net-ipv4-addressing>net-arp');
  const texts = await page.evaluate(() => (window as unknown as { stickers: string[] }).stickers);
  expect(texts.some((t) => /^CLEARED \d+ min$/.test(t))).toBe(true);
});

test('packet arrival steps a ring out at Print, not at Plain (MAP-13c)', async ({ page }) => {
  await page.goto('/#/review/net-ipv4-addressing');
  await expect(page.getByTestId('scene-canvas')).toHaveAttribute('data-ready', 'true');
  await rateGood(page);
  await expect(page.getByTestId('scene-canvas')).toHaveAttribute('data-pulses', '3', { timeout: 6000 });
});

test('no arrival ring at Plain', async ({ page }) => {
  await page.goto('/#/review/net-ipv4-addressing');
  await page.getByRole('button', { name: 'Plain', exact: true }).click();
  await expect(page.getByTestId('scene-canvas')).toHaveAttribute('data-ready', 'true');
  await rateGood(page);
  await expect(page.getByTestId('scene-canvas')).toHaveAttribute('data-release-log', /net-icmp-ping/, { timeout: 6000 });
  await expect(page.getByTestId('scene-canvas')).not.toHaveAttribute('data-pulses', /./);
});

test('under reduced motion the stamp still shows, with no animation (MAP-13a, A11Y-02)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/teachback/net-default-gateway');
  await page.getByLabel('Your explanation').fill('My own words about the concept.');
  await page.getByRole('button', { name: 'Show rubric' }).click();
  await page.getByLabel('Fixture key point one').check();
  await page.getByRole('button', { name: 'Save teach-back' }).click();
  await page.getByRole('link', { name: 'Open the Grid' }).click();
  const stamp = page.locator('[data-testid="concept-row"][data-id="net-default-gateway"] [data-testid="stamp"]');
  await expect(stamp).toBeVisible();
  expect(await stamp.evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
});

test('each map event is one line of facts in the live region and a ticker cell (A11Y-05, STY-06a)', async ({ page }) => {
  await page.goto('/#/teachback/net-default-gateway');
  await page.getByLabel('Your explanation').fill('My own words about the concept.');
  await page.getByRole('button', { name: 'Show rubric' }).click();
  await page.getByLabel('Fixture key point one').check();
  await page.getByLabel('Fixture key point two').check();
  await page.getByRole('button', { name: 'Save teach-back' }).click();
  await page.getByRole('link', { name: 'Open the Grid' }).click();
  const line = page.getByTestId('event-line');
  await expect(line).toHaveAttribute('aria-live', 'polite');
  await expect(line).toHaveText('Fixture net-default-gateway Locked > Down, mastery +0.20');
  await expect(page.getByTestId('ticker-event').first()).toHaveText(/^\d\d:\d\d STATE Fixture net-default-gateway DOWN$/);
  // The status values still lead the band.
  expect(await page.getByTestId('ticker-track').textContent()).toMatch(/^DUE \d+ cards · /);
});
