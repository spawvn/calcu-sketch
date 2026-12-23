import { expect, test } from '@playwright/test';
import {
  drawingState,
  mouseStroke,
  open,
  openStudio,
  screenName,
  speedUp,
  typeAnswer,
  untilReady,
  watchErrors,
} from './helpers';

const caption = (page: import('@playwright/test').Page) => page.getByTestId('caption');

test.describe('what a screen shows about itself', () => {
  test('Stip wears a question mark, and says once that he can be asked for a tip', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.evaluate(() => window.__cs.go({ name: 'play', page: 'c1p1' }));
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    await expect(page.locator('[data-testid="stip"] .stip-ask')).toBeVisible();

    // the first wrong number since the game was opened: the offer comes with what was wrong about it
    let st = await untilReady(page);
    await typeAnswer(page, (st.expected as number) + 1);
    await expect(caption(page)).toContainText('Tik op mij!');
    // and never a second time
    st = await untilReady(page);
    await typeAnswer(page, (st.expected as number) + 2);
    await expect.poll(async () => (await untilReady(page)).done).toBe(false);
    await expect(caption(page)).not.toContainText('Tik op mij!');
    expect(errors).toEqual([]);
  });

  test('a player who has found Stip is not told where he is', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.evaluate(() => window.__cs.go({ name: 'play', page: 'c1p1' }));
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    await untilReady(page);
    await page.getByTestId('stip').click();
    const st = await untilReady(page);
    await typeAnswer(page, (st.expected as number) + 1);
    await untilReady(page);
    await expect(caption(page)).not.toContainText('Tik op mij!');
    expect(errors).toEqual([]);
  });

  test('what was drawn for the adventure can be drawn again from the wall of pages', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.evaluate(() => window.__cs.go({ name: 'pages' }));
    await expect.poll(() => screenName(page)).toBe('pages');
    // the helper, the hero and the name were asked for on the way in; nothing else has been yet
    for (const id of ['helper', 'hero', 'name']) await expect(page.getByTestId(`story-${id}`)).toBeVisible();
    await expect(page.locator('[data-testid^="story-c"]')).toHaveCount(0);

    await page.getByTestId('story-hero').click();
    await expect(page.getByTestId('studio')).toBeVisible();
    await expect(page.getByTestId('studio-prompt')).toContainText('Teken je held!');
    await mouseStroke(page, [
      [300, 300],
      [520, 320],
      [480, 700],
      [300, 300],
    ]);
    await page.getByTestId('done').click();
    // back at the wall, not on the cover and not in the story
    await expect.poll(() => screenName(page)).toBe('pages');
    // and what was drawn is the hero now: opening it again shows it
    await page.getByTestId('story-hero').click();
    await expect(page.getByTestId('studio')).toBeVisible();
    const hero = await drawingState(page);
    expect(hero.id).toBe('hero');
    expect(hero.marks).toBeGreaterThan(0);

    await page.getByTestId('done').click();
    await expect.poll(() => screenName(page)).toBe('pages');

    // what a page of the adventure asks for comes onto the wall once it has been asked for
    await page.evaluate(() =>
      window.__cs.go({
        name: 'studio',
        id: 'c1.spot',
        kind: 'prop',
        prompt: 'studio.c1p2',
        back: { name: 'pages' },
      }),
    );
    await expect(page.getByTestId('studio-prompt')).toContainText('Teken een vlek!');
    await mouseStroke(page, [
      [400, 400],
      [600, 420],
      [500, 600],
      [400, 400],
    ]);
    await page.getByTestId('done').click();
    await expect.poll(() => screenName(page)).toBe('pages');
    await expect(page.getByTestId('story-c1.spot')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('a tall name stays between the title and the doors of the cover', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page);
    await openStudio(page, 'name', 'name');
    await mouseStroke(page, [
      [480, 120],
      [500, 500],
      [520, 900],
    ]);
    await page.getByTestId('done').click();
    await expect.poll(() => screenName(page)).toBe('cover');
    const name = await page.evaluate(() => {
      const s = window.__cs.showing.value?.scene as unknown as
        | { name: { width: number; height: number; y: number } }
        | undefined;
      return s ? { w: s.name.width, h: s.name.height, y: s.name.y } : null;
    });
    expect(name).not.toBeNull();
    // the line under the title is at about 250 page units; the name's top stays below it
    expect((name?.y ?? 0) - (name?.h ?? 999)).toBeGreaterThan(250);
    expect(name?.w ?? 999).toBeLessThanOrEqual(520.5);

    // a written name is wide: it may use the width it has
    await openStudio(page, 'name', 'name');
    await page.getByTestId('clear').dispatchEvent('pointerdown');
    await page.waitForTimeout(900);
    await page.getByTestId('clear').dispatchEvent('pointerup');
    await mouseStroke(page, [
      [150, 480],
      [500, 520],
      [860, 480],
    ]);
    await page.getByTestId('done').click();
    await expect.poll(() => screenName(page)).toBe('cover');
    const wide = await page.evaluate(() => {
      const s = window.__cs.showing.value?.scene as unknown as { name: { width: number; height: number } };
      return { w: s.name.width, h: s.name.height };
    });
    expect(wide.w).toBeGreaterThan(400);
    expect(wide.h).toBeLessThanOrEqual(118.5);
    expect(errors).toEqual([]);
  });
});
