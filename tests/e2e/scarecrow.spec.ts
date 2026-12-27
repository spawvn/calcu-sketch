import { expect, test } from '@playwright/test';
import { fastForward, open, playPage, screenName, speedUp, watchErrors } from './helpers';

test('the scarecrow comes to stand in the tulips when its page is painted', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await page.evaluate(() => window.__cs.go({ name: 'play', page: 'c4p3' }));
  await expect.poll(() => screenName(page)).toBe('play');
  const placed = () =>
    page.evaluate(() => {
      const s = window.__cs.showing.value?.scene as unknown as {
        asked: { id: string };
        placed: { drawing: { id: string }; size: number; alpha: number; lift: number } | null;
      };
      const p = s.placed;
      return p && { mine: p.drawing.id === s.asked.id, size: p.size, alpha: p.alpha, lift: p.lift };
    });
  await speedUp(page);
  expect(await placed()).toBeNull();
  await playPage(page);
  await fastForward(page, 3000);
  const it = await placed();
  expect(it?.mine).toBe(true);
  expect(it?.alpha).toBe(1);
  // larger than the ones in the crowd, which are 84
  expect(it?.size).toBeGreaterThan(160);
  expect(errors).toEqual([]);
});
