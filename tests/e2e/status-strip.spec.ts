import { test, expect } from '@playwright/test';

test('the status strip shows at Plain, each readout a number with a unit (STY-06, VOX-08)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Plain', exact: true }).click();
  const strip = page.getByTestId('status-strip');
  await expect(strip).toBeVisible();
  await expect(page.getByTestId('readout')).toHaveCount(5);
  for (const r of await page.getByTestId('readout').all()) {
    expect((await r.textContent())!.trim()).toMatch(/^[A-Za-z -]+\s\d+\s[a-z ]+$/);
  }
  await expect(page.getByTestId('ticker')).toBeHidden();
});

test('the ticker band shows only the live values, as the same numbers the strip shows', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('readout')).toHaveCount(5);
  const values = await page.getByTestId('readout').evaluateAll((els) => els.map((e) => e.querySelector('b')!.textContent!));
  const ticker = (await page.getByTestId('ticker-track').textContent())!;
  const first = ticker.split(' · ').slice(0, 5).join(' · ');
  expect(first.match(/\d+/g)).toEqual(values);
  expect(ticker).toMatch(/^DUE \d+ cards · OUTAGES \d+ active · BLAST \d+ concepts · STREAK \d+ study days · TESTIMONY \d+ due/);
});

test('the ticker scrolls at Static, pauses on hover and on focus, and is static with reduced motion', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Static', exact: true }).click();
  const track = page.getByTestId('ticker-track');
  const state = () => track.evaluate((e) => getComputedStyle(e).animationPlayState + ':' + getComputedStyle(e).animationName);
  expect(await state()).toBe('running:ticker-scroll');
  await page.getByTestId('ticker').hover();
  expect(await state()).toBe('paused:ticker-scroll');
  await page.mouse.move(0, 400);
  expect(await state()).toBe('running:ticker-scroll');
  await page.getByTestId('ticker').focus();
  expect(await state()).toBe('paused:ticker-scroll');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'true');
  await expect.poll(state).toMatch(/:none$/);
});

test('at Print the ticker band is static', async ({ page }) => {
  await page.goto('/');
  const name = await page.getByTestId('ticker-track').evaluate((e) => getComputedStyle(e).animationName);
  expect(name).toBe('none');
});

test('the teach-backs-due readout counts concepts past their ladder date (SCR-09b)', async ({ page }) => {
  await page.goto('/#/settings');
  await expect(page.locator('h1')).toBeVisible();
  await page.waitForTimeout(300);
  // Two teach-backs whose step-1 date (one day) has passed, one that is not due yet.
  const DAY = 86_400_000;
  await page.evaluate((day) => new Promise<void>((resolve) => {
    const open = indexedDB.open('nullroute');
    open.onsuccess = () => {
      const tx = open.result.transaction('teachbacks', 'readwrite');
      const row = (conceptId: string, ago: number) => ({ conceptId, timestamp: Date.now() - ago, text: 'x', keyPointHits: [0], misconceptionHits: [], score: 0.8 });
      tx.objectStore('teachbacks').add(row('net-arp', 2 * day));
      tx.objectStore('teachbacks').add(row('net-default-gateway', 3 * day));
      tx.objectStore('teachbacks').add(row('net-icmp-ping', 1000));
      tx.oncomplete = () => resolve();
    };
  }), DAY);
  await page.goto('/#/grid');
  await expect(page.locator('[data-testid="readout"][data-id="testimony"] b')).toHaveText('2');
  for (const level of ['Plain', 'Print', 'Static']) {
    await page.getByRole('button', { name: level, exact: true }).click();
    await expect(page.locator('[data-testid="readout"][data-id="testimony"]')).toBeVisible();
  }
});
