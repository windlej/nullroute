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

test.use({ viewport: { width: 1440, height: 900 } });

// net-arp, net-default-gateway, and net-icmp-ping were last reviewed 40 days ago, so two links are Down:
// arp > default-gateway and default-gateway > icmp. Equal R_seen makes each prerequisite the cause (arp, then
// default-gateway), and arp is a prerequisite of default-gateway, so both outages form one incident rooted at arp.
// Blast sets {gateway, icmp} and {icmp}: the union is 2.
const stale = () => [...seedCards('net-arp', 40), ...seedCards('net-default-gateway', 40), ...seedCards('net-icmp-ping', 40)];

test('lists one incident with its root, state, time open, outages, and fix paths in fix order (MAP-04b to MAP-04d)', async ({ page }) => {
  await seed(page, stale());
  await page.goto('/#/outages');
  const inc = page.getByTestId('incident');
  await expect(inc).toHaveCount(1);
  await expect(page.getByTestId('outage-summary')).toHaveText('Incidents 1, outages 2, largest blast radius 2');
  await expect(inc.getByRole('heading').first()).toHaveText('Incident: Fixture net-arp');
  await expect(inc.getByTestId('blast')).toHaveText('2');
  await expect(inc.getByTestId('incident-state')).toHaveText('OPEN');
  await expect(inc.getByTestId('incident-open')).toHaveText(/^\d+ min$/);
  await expect(inc.getByTestId('incident-opened')).toHaveText(/^\d{4}-\d\d-\d\d \d\d:\d\d$/);
  await expect(inc.getByTestId('incident-member')).toHaveCount(2);
  expect(await inc.getByTestId('fix-cause').evaluateAll((els) => els.map((e) => e.getAttribute('data-concept')))).toEqual(['net-arp', 'net-default-gateway']);
  const first = inc.getByTestId('fix-cause').first();
  await expect(first.getByRole('link', { name: /Review due cards/ })).toBeVisible();
  await expect(first.getByRole('link', { name: /Run lab/ })).toBeVisible();
  await expect(first.getByRole('link', { name: /Redo teach-back/ })).toBeVisible();
});

test('each root shows a labeled fix estimate (MAP-04f)', async ({ page }) => {
  await seed(page, stale());
  await page.goto('/#/outages');
  await expect(page.getByTestId('incident-estimate')).toHaveText(/^Estimate \d of 2 outages clear if every due card of Fixture net-arp is rated Hard or better$/);
});

test('each fix path opens by keyboard alone', async ({ page }) => {
  await seed(page, stale());
  await page.goto('/#/outages');
  const first = page.getByTestId('fix-cause').first();
  for (const [name, url] of [[/Review due cards/, /#\/review\/net-arp$/], [/Redo teach-back/, /#\/teachback\/net-arp$/], [/Run lab/, /#\/lab\/lab-dead-air$/]] as const) {
    const link = first.getByRole('link', { name }).first();
    await link.focus();
    await expect(link).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(url);
    await page.goto('/#/outages');
    await expect(page.getByTestId('incident')).toHaveCount(1);
  }
});

test('the review fix path queues only that concept', async ({ page }) => {
  await seed(page, stale());
  await page.goto('/#/review/net-arp');
  await page.reload();
  // net-arp has three cards, all reviewed 40 days ago, so all three are due.
  await expect(page.getByText(/Card 1 of 3\b/)).toBeVisible();
});

test('the incident turns Working after a review on one of its concepts (MAP-04d)', async ({ page }) => {
  await seed(page, stale());
  await page.goto('/#/outages');
  await expect(page.getByTestId('incident-state')).toHaveText('OPEN');
  await page.goto('/#/review/net-default-gateway');
  await page.getByRole('button', { name: 'Show answer' }).click();
  await page.getByRole('button', { name: 'Again', exact: true }).click();
  await page.goto('/#/outages');
  await expect(page.getByTestId('incident-state')).toHaveText('WORKING');
});

test('the Outages view shows the scene; selecting an incident lights its concepts and fits the camera (MAP-14)', async ({ page }) => {
  await seed(page, stale());
  await page.goto('/#/outages');
  const canvas = page.getByTestId('scene-canvas');
  await expect(canvas).toHaveAttribute('data-ready', 'true');
  await expect(canvas).toBeVisible();
  const show = page.getByTestId('incident-show');
  await show.focus();
  await page.keyboard.press('Enter');
  await expect(show).toHaveAttribute('aria-pressed', 'true');
  await expect(canvas).toHaveAttribute('data-fit', 'net-arp,net-default-gateway,net-icmp-ping');
  await expect(canvas).toHaveAttribute('data-focus', /^set:/);
  await expect.poll(async () => JSON.parse((await canvas.getAttribute('data-dim'))!)['net-cidr-subnet-masks']).toBe(3);
  // Every fitted node sits inside the free area.
  const free = await page.locator('.outages-view .free-area').boundingBox();
  const pos = JSON.parse((await canvas.getAttribute('data-positions'))!) as Record<string, [number, number]>;
  for (const id of ['net-arp', 'net-default-gateway', 'net-icmp-ping']) {
    const [x, y] = pos[id]!;
    expect(x).toBeGreaterThanOrEqual(free!.x);
    expect(x).toBeLessThanOrEqual(free!.x + free!.width);
    expect(y).toBeGreaterThanOrEqual(free!.y);
    expect(y).toBeLessThanOrEqual(free!.y + free!.height);
  }
  // Pressing again clears it.
  await show.click();
  await expect(canvas).toHaveAttribute('data-fit', '');
});

test('the Grid outage window lists incidents', async ({ page }) => {
  await seed(page, stale());
  await page.goto('/#/grid');
  await expect(page.getByTestId('mini-incident')).toHaveCount(1);
  await expect(page.getByTestId('mini-incident')).toContainText('Incident: Fixture net-arp · 2 outages · OPEN');
});

test('axe finds no violations on the Outages panel', async ({ page }) => {
  await seed(page, stale());
  await page.goto('/#/outages');
  await expect(page.getByTestId('incident')).toHaveCount(1);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
});

test('with no stale reviews there are no outages', async ({ page }) => {
  await seed(page, seedCards('net-arp', 0));
  await page.goto('/#/outages');
  await expect(page.getByTestId('outage-summary')).toHaveText('Incidents 0, outages 0, largest blast radius 0');
});

/** Rates card `n` (1-based) Good, whatever its type. */
async function rateGood(page: Page, n: number): Promise<void> {
  await expect(page.locator('.review-window .meta')).toContainText(`Card ${n} of`);
  if (await page.getByTestId('card-type').textContent() === 'Troubleshoot') {
    while (await page.getByRole('button', { name: 'Good', exact: true }).count() === 0) {
      if (await page.getByRole('button', { name: 'Show step' }).count()) await page.getByRole('button', { name: 'Show step' }).click();
      else await page.getByRole('button', { name: 'Next step' }).click();
    }
  } else {
    await page.getByRole('button', { name: 'Show answer' }).click();
  }
  await page.getByRole('button', { name: 'Good', exact: true }).click();
}

// ipv4-addressing fresh and arp 40 days stale: the link ipv4 > arp is Down, caused by arp.
test('clearing the last outage of an incident announces it, and the log lists the outage with its times (MAP-04e, MAP-04g)', async ({ page }) => {
  const fresh = (() => {
    const t = Date.now();
    return bundle.cards.filter((c) => c.concept === 'net-ipv4-addressing').map((c) => ({
      cardId: c.id, ...reviewCard(newCardState(t), 'easy', fixedClock(t)).state, suspended: false, buriedUntil: null,
    }));
  })();
  await seed(page, [...fresh, ...seedCards('net-arp', 40)]);
  await page.goto('/#/outages');
  await expect(page.getByTestId('incident')).toHaveCount(1);
  await expect(page.getByTestId('log-row')).toHaveCount(0);
  await page.goto('/#/review/net-arp');
  await page.evaluate(() => {
    const w = window as unknown as { lines: string[] };
    w.lines = [];
    const el = document.querySelector('[data-testid="event-line"]')!;
    new MutationObserver(() => w.lines.push(el.textContent ?? '')).observe(el, { subtree: true, childList: true, characterData: true });
  });
  for (let i = 1; i <= 3; i++) await rateGood(page, i);
  await expect.poll(() => page.evaluate(() => (window as unknown as { lines: string[] }).lines.join(' | ')))
    .toMatch(/Incident Fixture net-arp, 1 outages, cleared after \d+ min/);
  await page.goto('/#/outages');
  await expect(page.getByTestId('incident')).toHaveCount(0);
  const row = page.getByTestId('log-row');
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('Link: Fixture net-ipv4-addressing > Fixture net-arp');
  await expect(row.getByTestId('log-raised')).toHaveText(/^\d{4}-\d\d-\d\d \d\d:\d\d$/);
  await expect(row.getByTestId('log-cleared')).toHaveText(/^\d{4}-\d\d-\d\d \d\d:\d\d$/);
  await expect(row.getByTestId('log-open')).toHaveText(/^\d+ min$/);
});
