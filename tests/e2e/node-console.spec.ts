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

const row = (page: Page, id: string) => page.locator(`[data-testid="concept-row"][data-id="${id}"]`);

test.beforeEach(async ({ page }) => {
  await seed(page, [...seedCards('net-ipv4-addressing', 0), ...seedCards('net-arp', 40), ...seedCards('net-default-gateway', 40)]);
  await page.goto('/#/grid');
  await expect(row(page, 'net-arp')).toBeVisible();
});

test('a click opens the console with health, mastery, components, due, blast, outages, and ladder (MAP-12a)', async ({ page }) => {
  await expect(page.getByTestId('node-console')).toHaveCount(0);
  await row(page, 'net-arp').click();
  const c = page.getByTestId('node-console');
  await expect(c).toBeVisible();
  await expect(c.getByRole('heading')).toHaveText('Node: Fixture net-arp');
  await expect(c.getByTestId('node-health')).toHaveAttribute('data-health', /healthy|aging|down|unseen|locked/);
  await expect(c.getByTestId('node-mastery')).toHaveText(/^\d(\.\d+)?$/);
  for (const k of ['R', 'L', 'T']) await expect(c.getByTestId(`node-${k}`)).toHaveText(/\d\.\d\d|None/);
  await expect(c.getByTestId('node-due')).toHaveText(/^\d+ cards$/);
  // net-arp's dependents in the fixture graph: net-default-gateway and net-icmp-ping.
  await expect(c.getByTestId('node-blast')).toHaveText('2 concepts');
  await expect(c.getByTestId('node-outages')).toContainText('Link: Fixture net-arp > Fixture net-default-gateway');
  await expect(c.getByTestId('node-ladder')).toHaveText(/Not taught back/);
});

test('the console offers review, lab, teach-back, and the concept page (MAP-12b)', async ({ page }) => {
  await row(page, 'net-arp').click();
  const c = page.getByTestId('node-console');
  await expect(c.getByRole('link', { name: /^Review \(3 due\)$/ })).toHaveAttribute('href', '#/review/net-arp');
  await expect(c.getByRole('link', { name: /^Lab: / }).first()).toHaveAttribute('href', '#/lab/lab-dead-air');
  await expect(c.getByRole('link', { name: 'Teach back' })).toHaveAttribute('href', '#/teachback/net-arp');
  await expect(c.getByRole('link', { name: 'Open concept page' })).toHaveAttribute('href', '#/concept/net-arp');
});

test('Enter opens it with focus on the first action, Escape closes it and returns focus, double-click opens the page (MAP-12c)', async ({ page }) => {
  await row(page, 'net-arp').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-testid="node-console"] [data-action]:focus')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('node-console')).toHaveCount(0);
  await expect(row(page, 'net-arp')).toBeFocused();
  await row(page, 'net-arp').dblclick();
  await expect(page).toHaveURL(/#\/concept\/net-arp$/);
});

// Scoped to the console: a focused row dims unrelated rows (MAP-08), whose faded meta text is a known contrast finding.
test('axe finds no violations in the console', async ({ page }) => {
  await row(page, 'net-arp').click();
  await expect(page.getByTestId('node-console')).toBeVisible();
  const results = await new AxeBuilder({ page }).include('[data-testid="node-console"]').analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
});
