import { expect, type Page, test } from '@playwright/test';
import { open, playState, screenName, settle, speedUp, typeAnswer, untilReady, watchErrors } from './helpers';

/** How many times a (pretend) new version was put in during this visit. */
const updates = (page: Page): Promise<number> =>
  page
    .evaluate(() => Number(sessionStorage.getItem('cs-updates') ?? 0))
    // asked in the middle of the reload that puts the version in: there is no page to ask yet
    .catch(() => -1);

/** Marks the page that is loaded now, so the test can tell when the reload has brought a new one. */
const markPage = (page: Page): Promise<void> =>
  page.evaluate(() => {
    (window as unknown as { __old?: boolean }).__old = true;
  });

/** Waits until the reload that puts a version in is over: a new page is up, and the game on it. */
async function reloaded(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page
        .evaluate(
          () =>
            (window as unknown as { __old?: boolean }).__old !== true &&
            window.__cs?.ready === true &&
            window.__cs.showing.value !== null,
        )
        // asked while the old page is going away
        .catch(() => false),
    )
    .toBe(true);
}

test.describe('a new version', () => {
  test('waits while a page is being played, and is put in on the map without losing an answer', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    await speedUp(page);
    await page.getByTestId('door-adventure').click();
    await page.getByTestId('map-next').click();
    await expect.poll(() => screenName(page)).toBe('play');
    const first = await untilReady(page);
    await typeAnswer(page, first.expected as number);
    const second = await untilReady(page);
    expect(second.dabs.filled).toBe(1);

    // a new version arrives in the middle of the page: nothing may happen
    await page.evaluate(() => window.__cs.fakeUpdate());
    await typeAnswer(page, second.expected as number);
    const third = await untilReady(page);
    expect(third.dabs.filled).toBe(2);
    expect(await updates(page)).toBe(0);
    expect(await page.evaluate(() => window.__cs.updateWaiting())).toBe(true);
    expect(await screenName(page)).toBe('play');

    // leaving the page for the map: now it is put in, by one reload, and the game comes back on the map
    await markPage(page);
    await page.getByTestId('play-leave').click();
    await reloaded(page);
    expect(await updates(page)).toBe(1);
    await settle(page);
    await expect.poll(() => screenName(page)).toBe('map');
    expect(await page.evaluate(() => window.__cs.updateWaiting())).toBe(false);

    // the page in hand is where it was left: two dabs, the third sum waiting
    await speedUp(page);
    await page.getByTestId('map-next').click();
    await expect.poll(() => screenName(page)).toBe('play');
    await untilReady(page);
    const back = await playState(page);
    expect(back.dabs.filled).toBe(2);
    expect(back.sum).toBe(third.sum);
    expect(await updates(page)).toBe(1);
    expect(errors).toEqual([]);
  });

  test('is put in on the cover at once, and never in the drawing studio', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.getByTestId('door-pages').click();
    await page.getByTestId('page-new').click();
    await expect.poll(() => screenName(page)).toBe('studio');
    await page.getByTestId('surprise').click();
    await page.evaluate(() => window.__cs.fakeUpdate());
    await page.waitForTimeout(400);
    expect(await updates(page)).toBe(0);
    await page.getByTestId('done').click();
    await expect.poll(() => screenName(page)).toBe('pages');
    expect(await updates(page)).toBe(0);
    // back on the cover: put in, and the drawing made just before is still on the wall
    await markPage(page);
    await page.getByTestId('back').click();
    await reloaded(page);
    expect(await updates(page)).toBe(1);
    await settle(page);
    await expect.poll(() => screenName(page)).toBe('cover');
    await page.getByTestId('door-pages').click();
    await expect(page.getByTestId('page-0')).toBeVisible();
    expect(errors).toEqual([]);
  });
});
