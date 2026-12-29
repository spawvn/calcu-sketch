/** After a boss there may be a detour. One is enough, and the map always shows where to go on. */
import { expect, type Page, test } from '@playwright/test';
import { open, playPage, screenName, settle, speedUp, untilReady, watchErrors } from './helpers';

const next = (page: Page) => page.getByTestId('map-next');

test('a detour leads to the next place, and a game that was waiting at one goes on', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  // a player who has beaten Captain Splash with shaky tables
  const waiting = (played: number) =>
    page.evaluate(async (n) => {
      const store = window.__cs.store as unknown as { set(k: string, v: unknown): Promise<void> };
      const game = window.__cs.game as unknown as { story: { value: Record<string, unknown> } };
      await store.set('story', {
        ...game.story.value,
        next: 'c2detour',
        done: ['c2boss', ...Array(n).fill('c2detour')],
        detours: { 2: n },
      });
    }, played);

  await waiting(0);
  await page.reload();
  await settle(page);
  await page.evaluate(() => window.__cs.go({ name: 'map' }));
  await expect(next(page)).toHaveAttribute('data-page', 'c2detour');
  await next(page).click();
  await expect.poll(() => screenName(page)).toBe('play');
  await speedUp(page);
  await untilReady(page);
  await playPage(page);
  await page.getByTestId('play-next').click();
  await expect.poll(() => screenName(page)).toBe('map');
  await expect(next(page)).toHaveAttribute('data-page', 'c3p1');
  await expect(next(page)).toHaveAttribute('data-open', 'true');

  // kept when the same detour was asked for again and again
  await waiting(2);
  await page.reload();
  await settle(page);
  await page.evaluate(() => window.__cs.go({ name: 'map' }));
  await expect(next(page)).toHaveAttribute('data-page', 'c3p1');
  expect(errors).toEqual([]);
});
