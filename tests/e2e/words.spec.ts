import { expect, type Page, test } from '@playwright/test';
import { open, playPage, screenName, speedUp, typeAnswer, untilReady, watchErrors } from './helpers';

/** Opens a page of the story and waits until its first sum can be answered. */
async function play(page: Page, id: string) {
  await page.evaluate((p) => window.__cs.go({ name: 'play', page: p }), id);
  await expect.poll(() => screenName(page)).toBe('play');
  await speedUp(page);
  return untilReady(page);
}

/** What the cutting board shows for the sum in hand. */
const board = (page: Page) =>
  page.evaluate(() => {
    const s = window.__cs.showing.value?.scene as unknown as {
      card: {
        value: {
          step: string;
          division: { divisor: number; notches: number[]; ladder: unknown[] } | null;
        } | null;
      };
    };
    const v = s.card.value;
    return {
      step: v?.step ?? '',
      divisor: v?.division?.divisor ?? 0,
      notches: v?.division?.notches.length ?? 0,
      ladder: v?.division?.ladder.length ?? 0,
    };
  });

test.describe('what Stip says fits what is on the page', () => {
  test('a long line keeps clear of the edge of the bubble, upright and sideways', async ({ page }) => {
    await open(page);
    for (const size of [
      { width: 1180, height: 820 },
      { width: 820, height: 1050 },
    ]) {
      await page.setViewportSize(size);
      for (const id of ['c1p1', 'c4p4', 'c5p1', 'c6p1']) {
        await page.evaluate((p) => window.__cs.go({ name: 'play', page: p }), id);
        await expect(page.getByTestId('caption')).not.toBeEmpty();
        // how far the words stay from the top and the bottom, before the bubble's little rise is counted
        const room = await page.getByTestId('caption').evaluate(async (el) => {
          await document.fonts.ready;
          await Promise.all(el.getAnimations().map((a) => a.finished));
          const words = document.createRange();
          words.selectNodeContents(el);
          const w = words.getBoundingClientRect();
          const b = el.getBoundingClientRect();
          return Math.min(w.top - b.top, b.bottom - w.bottom);
        });
        expect(room, `${id} at ${size.width} wide`).toBeGreaterThan(5);
      }
    }
  });

  test('a wrong number is talked about with the picture that is there, and with none when there is none', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    // a wrong number is a real try, not a guess that is shaken off
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    const caption = page.getByTestId('caption');

    // A split sum has no seats to fill: a wrong part is not told about empty places.
    let part = await play(page, 'c3p3');
    for (let n = 0; n < 20 && part.step !== 'part'; n++) {
      await typeAnswer(page, part.expected as number);
      part = await untilReady(page);
    }
    expect(part.step).toBe('part');
    const typed = (part.expected as number) + 13;
    await typeAnswer(page, typed);
    await expect(caption).toContainText(`minder dan ${typed}`);

    // A guided cut has a dotted line and no ladder: an unfair chunk is sent to the line, not to the ladder.
    let before = await play(page, 'c4p1');
    for (let n = 0; n < 20 && before.step !== 'cut'; n++) {
      await typeAnswer(page, before.expected as number);
      before = await untilReady(page);
    }
    const cut = await board(page);
    expect(cut.step).toBe('cut');
    expect(cut.notches).toBeGreaterThan(0);
    await expect(caption).toContainText('stippellijn');
    await expect(caption).toContainText('erboven');
    await typeAnswer(page, cut.divisor + 1);
    await expect(caption).toContainText(`${cut.divisor + 1} kun je niet eerlijk door ${cut.divisor} delen`);
    await expect(caption).toContainText('stippellijn');
    await expect(caption).not.toContainText('ladder');

    expect(errors).toEqual([]);
  });

  test('a page says the dotted lines are gone only once they are, and then at the cake it is true for', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    // every answer is a real try: a right number typed in no time would count as a lucky guess
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    const caption = page.getByTestId('caption');

    // New to cutting: the second cutting page still has dotted lines, and its opening line does not say
    // that they are gone.
    await page.evaluate(() => window.__cs.go({ name: 'play', page: 'c4p2' }));
    await expect.poll(() => screenName(page)).toBe('play');
    await expect(caption).toContainText('Nog meer taart');
    await speedUp(page);
    let now = await untilReady(page);
    for (let n = 0; n < 20 && now.step !== 'cut'; n++) {
      await typeAnswer(page, now.expected as number);
      now = await untilReady(page);
    }
    let cut = await board(page);
    expect(cut.notches).toBeGreaterThan(0);
    await expect(caption).toContainText('stippellijn');

    // Two cakes cut without a slip, and the next one comes without dotted lines: that is when Stip says so.
    for (let n = 0; n < 80 && !now.done; n++) {
      cut = await board(page);
      if (cut.step === 'cut' && cut.notches === 0) break;
      await typeAnswer(page, now.expected as number);
      now = await untilReady(page);
    }
    expect(cut).toMatchObject({ step: 'cut', notches: 0 });
    expect(cut.ladder).toBeGreaterThan(0);
    await expect(caption).toContainText('geen stippellijntjes meer');
    await playPage(page);

    // The same page again, for a player who now cuts without dotted lines: its own opening line is true.
    await page.evaluate(() => window.__cs.go({ name: 'map' }));
    await expect.poll(() => screenName(page)).toBe('map');
    await speedUp(page, 1);
    await page.evaluate(() => window.__cs.go({ name: 'play', page: 'c4p2' }));
    await expect.poll(() => screenName(page)).toBe('play');
    await expect(caption).toContainText('Geen stippellijntjes meer op de taart');
    await speedUp(page);
    now = await untilReady(page);
    for (let n = 0; n < 20 && now.step !== 'cut'; n++) {
      await typeAnswer(page, now.expected as number);
      now = await untilReady(page);
    }
    expect(await board(page)).toMatchObject({ step: 'cut', notches: 0 });
    // said once by the page; the first cut gets its ordinary line
    await expect(caption).not.toContainText('Kijk: geen stippellijntjes');

    expect(errors).toEqual([]);
  });
});
