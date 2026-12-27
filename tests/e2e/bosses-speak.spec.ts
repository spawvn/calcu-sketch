import { expect, test } from '@playwright/test';
import { open, playPage, screenName, speedUp, watchErrors } from './helpers';

/** Every line that was in a boss's own bubble, and whose it was; and whether Stip's bubble was ever there with it. */
async function listen(page: import('@playwright/test').Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { heard: string[]; both: boolean };
    w.heard = [];
    w.both = false;
    new MutationObserver(() => {
      const b = document.querySelector<HTMLElement>('[data-testid="boss-says"]');
      if (!b) return;
      const line = `${b.dataset.who}: ${b.textContent?.trim()}`;
      if (w.heard.at(-1) !== line) w.heard.push(line);
      if (document.querySelectorAll('[data-testid="caption"]').length > 1) w.both = true;
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true });
  });
}
const heard = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const w = window as unknown as { heard: string[]; both: boolean };
    return { who: w.heard.map((h) => h.split(':')[0]), both: w.both };
  });

for (const [id, who] of [
  ['c1boss', ['snurk']],
  ['c4boss', ['mijn', 'dijn']],
] as const)
  test(`${id}: what a boss says himself is in his own bubble, and Stip closes the page`, async ({ page }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.evaluate((p) => window.__cs.go({ name: 'play', page: p }), id);
    await expect.poll(() => screenName(page)).toBe('play');
    await listen(page);
    await speedUp(page);
    await playPage(page);
    await expect(page.getByTestId('play-next')).toBeVisible();
    expect(await heard(page)).toEqual({ who: [...who], both: false });
    await expect(page.getByTestId('boss-says')).toHaveCount(0);
    await expect(page.getByTestId('caption')).toBeVisible();
    expect(errors).toEqual([]);
  });

test('in the ending the Evil Eraser says for himself what he does from now on', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await page.evaluate(() => window.__cs.go({ name: 'scene', id: 'ending' }));
  await expect(page.getByTestId('caption')).toBeVisible();
  await expect(page.getByTestId('boss-says')).toHaveCount(0);
  await expect(page.getByTestId('scene-next')).toBeEnabled();
  await page.getByTestId('scene-next').click();
  await expect(page.getByTestId('boss-says')).toHaveAttribute('data-who', 'eraser');
  await expect(page.getByTestId('caption')).toHaveCount(1);
  await page.getByTestId('scene-next').click();
  await expect(page.getByTestId('boss-says')).toHaveCount(0);
  await expect(page.getByTestId('caption')).toBeVisible();
  expect(errors).toEqual([]);
});
