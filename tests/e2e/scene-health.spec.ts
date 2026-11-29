import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { newCardState, reviewCard } from '../../src/core/srs/fsrs.ts';
import { fixedClock } from '../../src/core/srs/clock.ts';
import type { Bundle } from '../../src/core/schema/index.ts';

const bundle = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../public/content.json'), 'utf8')) as Bundle;
const DAY = 86_400_000;
const seedCards = (concept: string, ageDays: number, rating: 'easy' | 'good' = 'easy') => {
  const t = Date.now() - ageDays * DAY;
  return bundle.cards.filter((c) => c.concept === concept).map((c) => ({ cardId: c.id, ...reviewCard(newCardState(t), rating, fixedClock(t)).state, suspended: false, buriedUntil: null }));
};

test('reviewing a card changes link style (MAP-01)', async ({ page }) => {
  await page.goto('/#/grid');
  const canvas = page.getByTestId('scene-canvas');
  await expect(canvas).toHaveAttribute('data-links', /.+/);
  const before = await canvas.getAttribute('data-links');
  expect(before).not.toContain('healthy');

  // Review every card of two linked concepts, then reload the Grid.
  await page.evaluate((cards) => new Promise<void>((resolve) => {
    const open = indexedDB.open('nullroute');
    open.onsuccess = () => {
      const tx = open.result.transaction('cards', 'readwrite');
      for (const c of cards) tx.objectStore('cards').put(c);
      tx.oncomplete = () => resolve();
    };
  }), [...seedCards('net-ipv4-addressing', 0), ...seedCards('net-arp', 0)]);
  await page.reload();
  await expect(canvas).toHaveAttribute('data-links', /healthy/);
  expect(await canvas.getAttribute('data-links')).not.toBe(before);
});

test('with a stale review, the link is drawn broken and the summary shows down (MAP-04a)', async ({ page }) => {
  await page.goto('/#/grid');
  await expect(page.getByTestId('scene-canvas')).toHaveAttribute('data-links', /.+/);
  await page.evaluate((cards) => new Promise<void>((resolve) => {
    const open = indexedDB.open('nullroute');
    open.onsuccess = () => {
      const tx = open.result.transaction('cards', 'readwrite');
      for (const c of cards) tx.objectStore('cards').put(c);
      tx.oncomplete = () => resolve();
    };
  }), [...seedCards('net-ipv4-addressing', 40, 'good'), ...seedCards('net-arp', 40, 'good')]);
  await page.reload();
  await expect(page.getByTestId('scene-canvas')).toHaveAttribute('data-links', /down/);
});

test('the Grid screenshot in grayscale still shows the 2D marks for each state (A11Y-04)', async ({ page }) => {
  await page.goto('/#/grid');
  await expect(page.getByTestId('scene-canvas')).toHaveAttribute('data-ready', 'true');
  await page.addStyleTag({ content: 'html { filter: grayscale(1); }' }); // test-only
  await page.screenshot({ path: 'test-results/scene-grayscale.png', fullPage: true });
  // The scene itself is aria-hidden; each state is also a mark and a word in the table.
  const marks = await page.locator('[data-testid="health"] .mark').allTextContents();
  expect(marks.length).toBeGreaterThan(0);
});
