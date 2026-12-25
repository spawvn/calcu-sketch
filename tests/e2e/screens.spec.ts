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

/**
 * How many pixels of a tile's picture have one colour of the kit: the pink of a cow's nose, or the blue the spot
 * is drawn in here, which nothing of the cow has.
 */
const colourIn = (
  page: import('@playwright/test').Page,
  tile: string,
  colour: 'pink' | 'blue',
): Promise<number> =>
  page.evaluate(
    ({ tile, colour }) => {
      const c = document.querySelector(`[data-testid="${tile}"] canvas`) as HTMLCanvasElement | null;
      const px = c?.getContext('2d')?.getImageData(0, 0, c.width, c.height).data;
      if (!px) return -1;
      let n = 0;
      for (let i = 0; i < px.length; i += 4) {
        const [r, g, b] = [px[i] as number, px[i + 1] as number, px[i + 2] as number];
        const is =
          colour === 'pink'
            ? r > 225 && g > 95 && g < 165 && b > 140 && b < 215
            : r < 120 && g > 80 && g < 150 && b > 190;
        if (is) n++;
      }
      return n;
    },
    { tile, colour },
  );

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

  test('what was drawn for the adventure can be drawn again from the wall of drawings, and each says what it is', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    // the door on the cover says what is behind it
    await expect(page.getByTestId('door-pages')).toHaveAttribute('aria-label', 'Mijn tekeningen');
    await page.getByTestId('door-pages').click();
    await expect.poll(() => screenName(page)).toBe('pages');
    await expect(page.getByTestId('page-title')).toHaveText('Mijn tekeningen');
    // the helper, the hero and the name were asked for on the way in; nothing else has been yet
    for (const id of ['helper', 'hero', 'name']) await expect(page.getByTestId(`story-${id}`)).toBeVisible();
    await expect(page.locator('[data-testid^="story-c"]')).toHaveCount(0);
    // each has its title under it, and is asked for again by that name
    await expect(page.getByTestId('title-helper')).toHaveText('Je helper');
    await expect(page.getByTestId('title-hero')).toHaveText('Je held');
    await expect(page.getByTestId('title-name')).toHaveText('Je naam');
    await expect(page.getByTestId('story-hero')).toHaveAttribute('aria-label', 'Opnieuw tekenen: Je held');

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
    // in blue, a colour the cow herself has nowhere
    await page.getByTestId('colour-10').click();
    await mouseStroke(page, [
      [400, 400],
      [600, 420],
      [500, 600],
      [400, 400],
    ]);
    await page.getByTestId('done').click();
    await expect.poll(() => screenName(page)).toBe('pages');
    await expect(page.getByTestId('story-c1.spot')).toBeVisible();
    await expect(page.getByTestId('title-c1.spot')).toHaveText('Koeienvlek');
    // a spot says nothing on its own: its picture is a cow that wears it. Her nose is pink, and nothing the
    // player drew here is. And the spot is on her: its blue is in the picture, in more than one place.
    expect(await colourIn(page, 'story-c1.spot', 'pink')).toBeGreaterThan(40);
    expect(await colourIn(page, 'story-hero', 'pink')).toBe(0);
    expect(await colourIn(page, 'story-c1.spot', 'blue')).toBeGreaterThan(60);
    expect(await colourIn(page, 'story-hero', 'blue')).toBe(0);
    // a title is inside its tile and under its picture, and it is there in full
    for (const id of ['hero', 'c1.spot']) {
      const at = await page.evaluate((id) => {
        const open = document.querySelector(`[data-testid="story-${id}"]`) as HTMLElement;
        const title = document.querySelector(`[data-testid="title-${id}"]`) as HTMLElement;
        const picture = open.querySelector('canvas') as HTMLElement;
        const tile = open.parentElement as HTMLElement;
        // measured on the tile as it lies before it is turned a little
        return {
          pictureEnd: open.offsetTop + picture.offsetTop + picture.offsetHeight,
          titleTop: title.offsetTop,
          titleEnd: title.offsetTop + title.offsetHeight,
          titleLeft: title.offsetLeft,
          titleRight: title.offsetLeft + title.offsetWidth,
          tileW: tile.clientWidth,
          tileH: tile.clientHeight,
          whole: title.scrollWidth <= title.clientWidth,
        };
      }, id);
      expect(at.titleTop, id).toBeGreaterThanOrEqual(at.pictureEnd - 1);
      expect(at.titleEnd, id).toBeLessThanOrEqual(at.tileH);
      expect(at.titleLeft, id).toBeGreaterThanOrEqual(0);
      expect(at.titleRight, id).toBeLessThanOrEqual(at.tileW);
      expect(at.whole, id).toBe(true);
    }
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
    // held until the page is empty, however long a slow machine takes over it
    await expect.poll(async () => (await drawingState(page)).visible).toBe(0);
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
