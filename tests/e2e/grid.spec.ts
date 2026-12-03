import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';
import { newCardState, reviewCard } from '../../src/core/srs/fsrs.ts';
import { fixedClock } from '../../src/core/srs/clock.ts';
import { conceptMastery } from '../../src/core/scoring/mastery.ts';
import { computeHealth } from '../../src/core/scoring/health.ts';
import { studyDayEnd } from '../../src/core/srs/study-day.ts';
import type { Bundle, Graph } from '../../src/core/schema/index.ts';

const root = path.resolve(import.meta.dirname, '../..');
const bundle = JSON.parse(fs.readFileSync(path.join(root, 'public/content.json'), 'utf8')) as Bundle;
const graph = JSON.parse(fs.readFileSync(path.join(root, 'public/graph.json'), 'utf8')) as Graph;
const DAY = 86_400_000;

/** Reviews every card of a concept `ageDays` ago, so R is a known function of time. */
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

/** The same numbers the app should show, from the core functions and the same inputs. */
function expected(stored: ReturnType<typeof seedCards>) {
  const now = Date.now();
  const byId = Object.fromEntries(stored.map((s) => [s.cardId, s]));
  const labConcepts = Object.fromEntries(bundle.labs.map((l) => [l.id, l.concepts]));
  const per = graph.nodes.map((n) => {
    const c = bundle.concepts.find((x) => x.id === n.id)!;
    const cards = bundle.cards.filter((k) => k.concept === n.id).map((k) => ({ platform: k.platform, suspended: false, state: byId[k.id] ?? null }));
    const m = conceptMastery({ conceptId: n.id, cards, labRuns: [], labConcepts, teachback: null, hasRubric: (c.rubric?.key_points.length ?? 0) > 0 }, { now });
    const seen = cards.some((k) => k.state?.lastReview != null);
    const end = studyDayEnd(now, 4);
    const due = cards.filter((k) => k.state && k.state.state !== 0 && k.state.due < end).length;
    return { id: n.id, title: c.title, prerequisites: c.prerequisites, m, seen, due };
  });
  const h = computeHealth(per.map((p) => ({ id: p.id, prerequisites: p.prerequisites, M: p.m.M, Rseen: p.m.Rseen, seen: p.seen })));
  return per.map((p) => ({
    title: p.title, M: p.m.M.toFixed(2), due: String(p.due), health: h.nodes[p.id]!,
    links: p.prerequisites.map((q) => h.links.find((l) => l.from === q && l.to === p.id)!.health),
  }));
}

const labels: Record<string, string> = { healthy: 'Healthy', aging: 'Aging', down: 'Down', locked: 'Locked', unseen: 'Unseen' };

test('2D rows match the graph.json nodes with equal health, mastery, and due counts (MAP-02)', async ({ page }) => {
  const stored = [...seedCards('net-ipv4-addressing', 0, 'easy'), ...seedCards('net-arp', 40), ...seedCards('net-cidr-subnet-masks', 3)];
  await seed(page, stored);
  await page.goto('/#/grid');
  await expect(page.getByTestId('concept-row')).toHaveCount(graph.nodes.length);
  const want = expected(stored);

  const rows = page.getByTestId('concept-row');
  const got: { title: string; M: string; due: string; health: string; links: string[] }[] = [];
  for (let i = 0; i < graph.nodes.length; i++) {
    const r = rows.nth(i);
    got.push({
      title: (await r.getByTestId('concept-title').textContent())!,
      M: (await r.getByTestId('mastery').textContent())!,
      due: (await r.getByTestId('due').textContent())!,
      health: (await r.getByTestId('health').getAttribute('data-health'))!,
      links: await r.getByTestId('prereq-link').evaluateAll((els) => els.map((e) => e.getAttribute('data-health')!)),
    });
  }
  const key = (x: { title: string }) => x.title;
  expect(got.sort((a, b) => key(a).localeCompare(key(b)))).toEqual(want.sort((a, b) => key(a).localeCompare(key(b))));
  // The seeded profile should exercise more than one state.
  expect(new Set(got.map((g) => g.health)).size).toBeGreaterThan(2);
});

test('axe finds no violations on the Grid', async ({ page }) => {
  await seed(page, seedCards('net-ipv4-addressing', 0, 'easy'));
  await page.goto('/#/grid');
  await expect(page.getByTestId('concept-row').first()).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
});

test('keyboard only: select, read health, mastery, due, read a link, open the node console with Enter (A11Y-01, MAP-12c)', async ({ page }) => {
  await seed(page, [...seedCards('net-ipv4-addressing', 0, 'easy'), ...seedCards('net-arp', 40)]);
  await page.goto('/#/grid');
  await expect(page.getByTestId('concept-row').first()).toBeVisible();
  // Tab to the table: the selected row holds the only tab stop.
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'concept-row')) break;
  }
  await expect(page.locator('[data-testid="concept-row"]:focus')).toHaveCount(1);
  // Move to the net-default-gateway row, which has prerequisites.
  for (let i = 0; i < 10; i++) {
    const title = await page.locator('[data-testid="concept-row"]:focus [data-testid="concept-title"]').textContent();
    if (title === 'Fixture net-default-gateway') break;
    await page.keyboard.press('ArrowDown');
  }
  const row = page.locator('[data-testid="concept-row"]:focus');
  await expect(row.getByTestId('concept-title')).toHaveText('Fixture net-default-gateway');
  await expect(row).toHaveAttribute('aria-selected', 'true');
  expect(await row.getByTestId('health').textContent()).toMatch(/Healthy|Aging|Down|Unseen|Locked/);
  expect(await row.getByTestId('mastery').textContent()).toMatch(/^\d\.\d\d$/);
  expect(await row.getByTestId('due').textContent()).toMatch(/^\d+$/);
  expect(await row.getByTestId('prereq-link').first().textContent()).toMatch(/Healthy|Aging|Down|Unseen|Locked/);
  // Enter opens the node console and moves focus to its first action (MAP-12c); its concept link opens the page.
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('node-console')).toBeVisible();
  await expect(page.locator('[data-testid="node-console"] [data-action]:focus')).toHaveCount(1);
  const open = page.getByTestId('node-console').getByRole('link', { name: 'Open concept page' });
  await open.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/concept\/net-default-gateway$/);
});

test('each health state is distinguishable in grayscale by mark and label (A11Y-04)', async ({ page }) => {
  await seed(page, [...seedCards('net-ipv4-addressing', 0, 'easy'), ...seedCards('net-arp', 40)]);
  await page.goto('/#/grid');
  await expect(page.getByTestId('concept-row').first()).toBeVisible();
  await page.addStyleTag({ content: 'html { filter: grayscale(1); }' }); // test-only, not app CSS
  await page.screenshot({ path: 'test-results/grid-grayscale.png', fullPage: true });
  const seen = await page.getByTestId('health').evaluateAll((els) => els.map((e) => ({
    state: e.getAttribute('data-health')!, mark: e.querySelector('.mark')!.textContent!, text: e.textContent!.trim(),
  })));
  const states = new Map<string, { mark: string; text: string }>();
  for (const s of seen) states.set(s.state, s);
  expect(states.size).toBeGreaterThan(2);
  const marks = [...states.values()].map((s) => s.mark);
  expect(new Set(marks).size).toBe(marks.length);
  for (const [state, s] of states) expect(s.text).toContain(labels[state]);
});
