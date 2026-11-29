import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { newCardState, reviewCard, retrievability } from '../../src/core/srs/fsrs.ts';
import { fixedClock } from '../../src/core/srs/clock.ts';
import type { Bundle } from '../../src/core/schema/index.ts';

const bundle = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../public/content.json'), 'utf8')) as Bundle;
const DAY = 86_400_000;

function seedCards(conceptId: string, ageDays: number, rating: 'good' | 'easy') {
  const t = Date.now() - ageDays * DAY;
  return bundle.cards.filter((c) => c.concept === conceptId).map((c) => ({
    cardId: c.id, ...reviewCard(newCardState(t), rating, fixedClock(t)).state, suspended: false, buriedUntil: null,
  }));
}

async function seed(page: Page, cards: object[], reviews: object[]): Promise<void> {
  await page.goto('/#/settings');
  await expect(page.locator('h1')).toBeVisible();
  await page.waitForTimeout(300);
  await page.evaluate(([c, r]) => new Promise<void>((resolve) => {
    const open = indexedDB.open('nullroute');
    open.onsuccess = () => {
      const tx = open.result.transaction(['cards', 'reviews'], 'readwrite');
      for (const x of c as object[]) tx.objectStore('cards').put(x);
      for (const x of r as object[]) tx.objectStore('reviews').add(x);
      tx.oncomplete = () => resolve();
    };
  }), [cards, reviews]);
}

const review = (daysAgo: number) => ({ cardId: 'card-net-arp-001', timestamp: Date.now() - daysAgo * DAY, rating: 'good', responseMs: 1000, confidence: null });

test('domain mastery, weakest concepts, and a streak that ends with the previous study day (SCR-04)', async ({ page }) => {
  // net-ipv4-addressing: easy just now, so R is 1. net-arp: good 40 days ago.
  const ipv4 = seedCards('net-ipv4-addressing', 0, 'easy');
  const arp = seedCards('net-arp', 40, 'good');
  await seed(page, [...ipv4, ...arp], [review(1), review(2), review(3)]);
  await page.goto('/#/dashboard');
  await expect(page.getByTestId('streak')).toHaveText('3');

  // Hand computation. Each concept has a lab (R, L, T all present) or a rubric:
  //   net-ipv4-addressing: R 1, L 0 (Dead Air not completed), T 0 (rubric, no teach-back), M = 0.5 * 1 / 1.0 = 0.50
  //   net-arp:             R = mean retrievability of 3 cards at 40 days, L 0, T 0, M = 0.5 * R
  const rArp = arp.map((c) => retrievability(c, Date.now())).reduce((a, b) => a + b, 0) / arp.length;
  const mArp = 0.5 * rArp;
  const addressing = (0.5 + mArp + 0) / 3; // net-cidr-subnet-masks is unseen with M 0
  const domains = await page.getByTestId('domain-row').allTextContents();
  expect(domains).toHaveLength(2);
  expect(domains[0]).toContain('addressing');
  expect(await page.getByTestId('domain-mastery').first().textContent()).toBe(addressing.toFixed(2));
  expect(await page.getByTestId('domain-mastery').nth(1).textContent()).toBe('0.00');

  const weak = await page.getByTestId('weak-row').allTextContents();
  expect(weak).toHaveLength(2);
  expect(weak[0]).toContain('Fixture net-arp');
  expect(await page.getByTestId('weak-mastery').first().textContent()).toBe(mArp.toFixed(2));
  expect(weak[1]).toContain('Fixture net-ipv4-addressing');
  expect(await page.getByTestId('weak-mastery').nth(1).textContent()).toBe('0.50');
});

test('streak is 0 when the last review was two study days ago', async ({ page }) => {
  await seed(page, [], [review(2), review(3)]);
  await page.goto('/#/dashboard');
  await expect(page.getByTestId('streak')).toHaveText('0');
});

test('a profile with no reviews shows an empty weakest list with an action', async ({ page }) => {
  await page.goto('/#/dashboard');
  await expect(page.getByText('No reviewed concepts yet.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open the review queue' })).toBeVisible();
});
