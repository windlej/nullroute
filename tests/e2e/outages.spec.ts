import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';
import { newCardState, reviewCard } from '../../src/core/srs/fsrs.ts';
import { fixedClock } from '../../src/core/srs/clock.ts';
import type { Bundle } from '../../src/core/schema/index.ts';

const bundle = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../public/content.json'), 'utf8')) as Bundle;
const DAY = 86_400_000;

function seedCards(conceptId: string, ageDays: number) {
  const t = Date.now() - ageDays * DAY;
  return bundle.cards.filter((c) => c.concept === conceptId).map((c) => ({
    cardId: c.id, ...reviewCard(newCardState(t), 'good', fixedClock(t)).state, suspended: false, buriedUntil: null,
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

// net-arp, net-default-gateway, and net-icmp-ping were last reviewed 40 days ago, so two links are Down:
// arp > default-gateway (blast radius 2: gateway, icmp) and default-gateway > icmp (blast radius 1).
const stale = () => [...seedCards('net-arp', 40), ...seedCards('net-default-gateway', 40), ...seedCards('net-icmp-ping', 40)];

test('lists two outages in blast-radius order, each with review, lab, and teach-back (MAP-04b, MAP-04c)', async ({ page }) => {
  await seed(page, stale());
  await page.goto('/#/outages');
  await expect(page.getByTestId('outage')).toHaveCount(2);
  const blasts = await page.getByTestId('blast').allTextContents();
  expect(blasts).toEqual(['2', '1']);
  await expect(page.getByTestId('outage-summary')).toHaveText('2 outages, largest blast radius 2');
  const first = page.getByTestId('outage').first();
  await expect(first.getByRole('link', { name: /Review due cards/ }).first()).toBeVisible();
  await expect(first.getByRole('link', { name: /Run lab/ }).first()).toBeVisible();
  await expect(first.getByRole('link', { name: /Redo teach-back/ }).first()).toBeVisible();
});

test('each fix path opens by keyboard alone', async ({ page }) => {
  await seed(page, stale());
  await page.goto('/#/outages');
  const first = page.getByTestId('outage').first();
  for (const [name, url] of [[/Review due cards/, /#\/review\/net-arp$/], [/Redo teach-back/, /#\/teachback\/net-arp$/], [/Run lab/, /#\/lab\/lab-dead-air$/]] as const) {
    const link = first.getByRole('link', { name }).first();
    await link.focus();
    await expect(link).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(url);
    await page.goto('/#/outages');
    await expect(page.getByTestId('outage')).toHaveCount(2);
  }
});

test('the review fix path queues only that concept', async ({ page }) => {
  await seed(page, stale());
  await page.goto('/#/review/net-arp');
  await page.reload();
  // net-arp has three cards, all reviewed 40 days ago, so all three are due.
  await expect(page.getByText(/Card 1 of 3\b/)).toBeVisible();
});

test('axe finds no violations on the Outages panel', async ({ page }) => {
  await seed(page, stale());
  await page.goto('/#/outages');
  await expect(page.getByTestId('outage')).toHaveCount(2);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
});

test('with no stale reviews there are no outages', async ({ page }) => {
  await seed(page, seedCards('net-arp', 0));
  await page.goto('/#/outages');
  await expect(page.getByTestId('outage-summary')).toHaveText('0 outages, largest blast radius 0');
});
