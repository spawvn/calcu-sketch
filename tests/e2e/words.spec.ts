import { expect, type Page, test } from '@playwright/test';
import { open, screenName, speedUp, typeAnswer, untilReady, watchErrors } from './helpers';

/** Opens a page of the story and waits until its first sum can be answered. */
async function play(page: Page, id: string) {
  await page.evaluate((p) => window.__cs.go({ name: 'play', page: p }), id);
  await expect.poll(() => screenName(page)).toBe('play');
  await speedUp(page);
  return untilReady(page);
}

/** What the cutting board shows for the monster in hand. */
const board = (page: Page) =>
  page.evaluate(() => {
    const s = window.__cs.showing.value?.scene as unknown as {
      card: {
        value: { step: string; division: { divisor: number; notches: number[]; ladder: unknown[] } | null };
      };
    };
    const v = s.card.value;
    return {
      step: v.step,
      divisor: v.division?.divisor ?? 0,
      notches: v.division?.notches.length ?? 0,
      ladder: v.division?.ladder.length ?? 0,
    };
  });

test.describe('what Stip says fits what is on the page', () => {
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
});
