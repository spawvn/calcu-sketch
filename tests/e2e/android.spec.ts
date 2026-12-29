/** An Android tablet: the back gesture, the page about installing, and words that fit the device. */
import { expect, type Page, test } from '@playwright/test';
import { open, screenName, settle, watchErrors } from './helpers';

test.use({
  userAgent:
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  hasTouch: true,
});

const up = (page: Page) =>
  page.waitForFunction(() => window.__cs?.ready === true && window.__cs.showing.value !== null);

/** What Chrome does with the gesture, it does with Escape on a keyboard: one close request. */
const swipeBack = (page: Page) => page.keyboard.press('Escape');

test('a new game says how to install it, and playing in the browser is fine too', async ({ page }) => {
  await page.goto('./');
  await up(page);
  const install = page.getByTestId('install');
  await expect(install).toContainText('startscherm');
  await page.getByTestId('install-lang-en').click();
  await expect(install).toContainText('Install app');
  await expect(install).not.toContainText(/iPad|Safari/);
  // all of it stays on the page, also on a small tablet
  for (const [width, height] of [
    [1280, 650],
    [1005, 560],
    [603, 850],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const l of ['nl', 'en']) {
      await page.getByTestId(`install-lang-${l}`).click();
      const spill = await install.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const parts = Array.from(el.children, (c) => c.getBoundingClientRect());
        return Math.max(...parts.map((r) => Math.max(box.top - r.top, r.bottom - box.bottom)));
      });
      expect(spill, `${width} × ${height} ${l}`).toBeLessThan(0);
    }
  }
  await page.getByTestId('install-look').click();
  await expect.poll(() => screenName(page)).toBe('lang');
  // what is drawn in the tab is kept there: nothing says otherwise
  await expect(page.getByTestId('ribbon')).toHaveCount(0);
});

test('a game that has begun is not asked again, and the grown-ups read about their tablet', async ({
  page,
}) => {
  await open(page);
  await page.reload();
  await up(page);
  expect(await screenName(page)).not.toBe('install');
  await settle(page);
  await page.evaluate(() => window.__cs.go({ name: 'parent' }));
  await expect(page.locator('#p-about')).toContainText('tablet');
  await expect(page.locator('#ui')).not.toContainText(/iPad|iCloud/);
});

test('the back gesture does what the arrow does', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chrome hands the gesture to a page');
  const errors = watchErrors(page);
  await open(page);
  const at = (name: string) => expect.poll(() => screenName(page)).toBe(name);
  const show = async (s: Record<string, unknown>) => {
    await page.evaluate((x) => window.__cs.go(x), s);
    await at(s.name as string);
    await page.waitForTimeout(150);
  };

  // twice in a row, without a touch in between
  await show({ name: 'play', page: 'c1p1' });
  await swipeBack(page);
  await at('map');
  await page.waitForTimeout(150);
  await swipeBack(page);
  await at('cover');

  // and again after coming back
  await show({ name: 'club' });
  await swipeBack(page);
  await at('back');

  // a drawing the story asks for has no arrow: a line from the edge of the screen must not end it
  await show({ name: 'studio', id: 'c2.fish', kind: 'prop', prompt: 'studio.c2p3', back: { name: 'map' } });
  await swipeBack(page);
  await swipeBack(page);
  await page.waitForTimeout(300);
  await at('studio');
  expect(errors).toEqual([]);
});
