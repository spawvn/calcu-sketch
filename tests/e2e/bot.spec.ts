import { expect, type Page, test } from '@playwright/test';
import {
  drawPuppet,
  firstClosedChapter,
  lineOf,
  mouseStroke,
  open,
  openStudio,
  playPage,
  releasedPages,
  screenName,
  speedUp,
  typeAnswer,
  untilReady,
  watchErrors,
} from './helpers';

/**
 * A bot plays the story as far as the release list goes. No page may be impossible to finish, whoever plays.
 * Returns the pages it played, in order.
 */
async function playChapters(
  page: Page,
  answer: (expected: number, n: number) => number,
  lines: string[] = [],
  seen: { ending?: boolean } = {},
): Promise<string[]> {
  const played: string[] = [];
  await page.getByTestId('door-adventure').click();
  await expect.poll(() => screenName(page)).toBe('map');
  for (let i = 0; i < 60; i++) {
    const next = page.getByTestId('map-next');
    if ((await next.count()) === 0 || (await next.getAttribute('data-open')) !== 'true') break;
    played.push((await next.getAttribute('data-page')) ?? '?');
    await next.click();
    // a page that asks for a drawing goes through the studio first: the bot leaves the ready-made doodle
    await expect.poll(() => screenName(page)).not.toBe('map');
    if ((await screenName(page)) === 'studio') await page.getByTestId('done').click();
    await expect.poll(() => screenName(page)).toBe('play');
    await playPage(page, answer);
    await page.getByTestId('play-next').click();
    await expect.poll(() => screenName(page)).not.toBe('play');
    if ((await screenName(page)) === 'scene') {
      // after the last page of the story: the ending, line by line
      seen.ending = true;
      for (let n = 0; n < 8 && (await screenName(page)) === 'scene'; n++) {
        await page.getByTestId('scene-next').click();
        await page.waitForTimeout(150);
      }
    }
    await expect.poll(() => screenName(page)).toBe('map');
    // what Stip says on the map after this page
    await expect(page.getByTestId('caption')).not.toBeEmpty();
    lines.push((await page.getByTestId('caption').textContent()) ?? '');
  }
  return played;
}

/**
 * After the story: the bot plays the four pages of the Leftovers and today's page from the back pages.
 * Returns how many pages it finished.
 */
async function playBackPages(page: Page, answer: (expected: number, n: number) => number): Promise<number> {
  let finished = 0;
  await page.getByTestId('map-back').click();
  await expect.poll(() => screenName(page)).toBe('back');
  for (const tile of ['back-leftovers', 'back-leftovers', 'back-leftovers', 'back-leftovers', 'back-daily']) {
    await expect(page.getByTestId(tile)).toBeEnabled();
    await page.getByTestId(tile).click();
    await expect.poll(() => screenName(page)).toBe('play');
    await playPage(page, answer);
    await page.getByTestId('play-next').click();
    await expect.poll(() => screenName(page)).toBe('back');
    await expect(page.getByTestId('back-line')).not.toBeEmpty();
    finished++;
  }
  return finished;
}

/**
 * The Monster Workshop: the bot draws three monsters, a square each, and takes one on at every size.
 * Returns how many it tamed.
 */
async function playWorkshop(page: Page, answer: (expected: number, n: number) => number): Promise<number> {
  let tamed = 0;
  await expect(page.getByTestId('back-workshop')).toBeEnabled();
  await page.getByTestId('back-workshop').click();
  await expect.poll(() => screenName(page)).toBe('workshop');
  for (const size of ['small', 'big', 'giant']) {
    await expect(page.getByTestId(`workshop-${size}`)).toBeDisabled();
    await page.getByTestId('workshop-draw').click();
    await expect.poll(() => screenName(page)).toBe('studio');
    await mouseStroke(page, lineOf(300, 300, 700, 300));
    await mouseStroke(page, lineOf(700, 300, 700, 700));
    await mouseStroke(page, lineOf(700, 700, 300, 700));
    await mouseStroke(page, lineOf(300, 700, 300, 300));
    await page.getByTestId('done').click();
    await expect.poll(() => screenName(page)).toBe('workshop');
    await page.getByTestId(`workshop-${size}`).click();
    await expect.poll(() => screenName(page)).toBe('play');
    await playPage(page, answer);
    await page.getByTestId('play-next').click();
    await expect.poll(() => screenName(page)).toBe('workshop');
    tamed++;
  }
  await page.getByTestId('back').click();
  await expect.poll(() => screenName(page)).toBe('back');
  await expect(page.getByTestId('back-workshop-sub')).toContainText(String(tamed));
  return tamed;
}

/**
 * The Ink Tower: the bot climbs with its own way of answering until it stands on floor `floors`, then types
 * wrong numbers until the parachute has landed. Returns the best height the game has kept.
 */
async function playTower(
  page: Page,
  answer: (expected: number, n: number) => number,
  floors: number,
): Promise<number> {
  await expect(page.getByTestId('back-tower')).toBeEnabled();
  await page.getByTestId('back-tower').click();
  await expect.poll(() => screenName(page)).toBe('play');
  const height = () => page.evaluate(() => window.__cs.game.tower.value?.height ?? 0);
  let landed = false;
  for (let n = 0; n < 900 && !landed; n++) {
    const st = await untilReady(page);
    if (st.done) landed = true;
    else {
      const up = (await height()) < floors;
      await typeAnswer(page, up ? answer(st.expected as number, n) : (st.expected as number) + 1);
    }
  }
  expect(landed).toBe(true);
  await page.getByTestId('play-next').click();
  await expect.poll(() => screenName(page)).toBe('back');
  await expect(page.getByTestId('back-line')).not.toBeEmpty();
  return page.evaluate(() => window.__cs.settings.value.towerBest);
}

/**
 * Stip's homework: the bot checks `sheets` sheets. Its first tap is where its way of answering says the slip is,
 * then it goes down the sheet; it types what its way of answering makes of the right number until the sheet
 * is right. Returns how many sheets the game has counted.
 */
async function playHomework(
  page: Page,
  answer: (expected: number, n: number) => number,
  sheets = 3,
): Promise<number> {
  await expect(page.getByTestId('back-homework')).toBeEnabled();
  await page.getByTestId('back-homework').click();
  await expect.poll(() => screenName(page)).toBe('homework');
  const sheet = page.getByTestId('homework');
  const key = (k: string) => page.getByTestId('numpad').locator(`[data-key="${k}"]`);
  for (let s = 0; s < sheets; s++) {
    await expect(sheet).toHaveAttribute('data-solved', 'false');
    const h = await page.evaluate(() => {
      const v = window.__cs.homework.value;
      if (!v) throw new Error('no sheet');
      return { lines: v.lines.length, wrongLine: v.wrongLine, right: v.right };
    });
    const guess = Math.abs(answer(h.wrongLine, s * 3 + 2)) % h.lines;
    const order = [guess, ...Array.from({ length: h.lines }, (_, i) => i).filter((i) => i !== guess)];
    for (const line of order) {
      // found, or pointed at by Stip after two misses
      if ((await sheet.getAttribute('data-picked')) !== '') break;
      await page.getByTestId(`hw-line-${line}`).click();
    }
    await expect(sheet).toHaveAttribute('data-picked', String(h.wrongLine));
    for (let n = 0; n < 4 && (await sheet.getAttribute('data-solved')) !== 'true'; n++) {
      for (const d of String(Math.max(0, answer(h.right, s * 3 + n)))) await key(d).click();
      await key('ok').click();
    }
    await expect(sheet).toHaveAttribute('data-solved', 'true');
    await expect(page.getByTestId('caption')).not.toBeEmpty();
    if (s < sheets - 1) await page.getByTestId('homework-next').click();
  }
  await page.getByTestId('back').click();
  await expect.poll(() => screenName(page)).toBe('back');
  const done = await page.evaluate(() => window.__cs.settings.value.homeworkDone);
  await expect(page.getByTestId('back-homework-sub')).toContainText(String(done));
  return done;
}

/**
 * WebKit on the CI machine paints without a graphics card and is about five times slower than a desk machine:
 * a bot that needs four minutes here needed more than twelve there.
 */
const CI = !!process.env.CI;

test.describe('a bot plays the released story', () => {
  test.setTimeout(CI ? 1_800_000 : 720_000);
  // The bots are about pages that can be finished, not about pixels. On the CI machine WebKit plays them at 1×,
  // with a quarter of the pixels to paint. BOT_SCALE=1 tries that out on any machine.
  test.use({
    deviceScaleFactor: async ({ browserName }, use) => {
      await use(Number(process.env.BOT_SCALE) || (CI && browserName === 'webkit' ? 1 : 2));
    },
  });
  const story = (played: string[]) => played.filter((p) => !p.endsWith('detour'));
  const closed = firstClosedChapter();

  for (const lang of ['nl', 'en'] as const) {
    test(`always right, in ${lang === 'nl' ? 'Dutch' : 'English'}: every page ends, the boss wakes, the next place waits`, async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page, './', { lang });
      if (lang === 'en') {
        // this bot's hero is a puppet from the workshop: the whole story is played with arms and legs that swing
        await openStudio(page, 'hero', 'hero');
        await drawPuppet(page);
        await page.getByTestId('done').click();
        await expect.poll(() => screenName(page)).toBe('cover');
        // and it plays without the music: one tap on the note on the cover
        await page.getByTestId('music-toggle').click();
        await expect(page.getByTestId('music-toggle')).toHaveAttribute('aria-pressed', 'false');
      } else {
        // this bot plays with the music on, as a new game starts, from the first page to the last
        await expect(page.getByTestId('music-toggle')).toHaveAttribute('aria-pressed', 'true');
      }
      await page.evaluate(() => window.__cs.setAnswerMs(2500));
      await speedUp(page);
      const lines: string[] = [];
      const seen: { ending?: boolean } = {};
      const played = await playChapters(page, (e) => e, lines, seen);
      // every released page was played, in order; a detour may come between two places
      expect(story(played)).toEqual(releasedPages());
      // after the third page of the day Stip yawns and suggests keeping the rest for tomorrow; it is only a suggestion
      expect(lines[2]).toContain(lang === 'nl' ? 'morgen' : 'tomorrow');
      expect(lines[0]).not.toContain(lang === 'nl' ? 'morgen' : 'tomorrow');
      const now = await page.evaluate(() => window.__cs.game.story.value);
      expect(now.done).toContain(`c${closed - 1}boss`);
      if (closed <= 5) {
        // the next place is not released: the map says so and its first page cannot be entered
        expect(now.next).toBe(`c${closed}p1`);
        await expect(page.getByTestId('map-next')).toHaveAttribute('data-open', 'false');
        await expect(page.getByTestId('caption')).toContainText(lang === 'nl' ? 'getekend' : 'being drawn');
      } else {
        // the whole story is out: the Evil Eraser is cut down to size, the ending was shown, the map says so
        expect(seen.ending).toBe(true);
        expect(now.ended).toBe(true);
        expect(now.next).toBeNull();
        await expect(page.getByTestId('caption')).toContainText(
          lang === 'nl' ? 'kleur terug' : 'colour back',
        );
        // and then the back pages: all of the Leftovers, and today's page
        expect(await playBackPages(page, (e) => e)).toBe(5);
        const after = await page.evaluate(() => window.__cs.game.story.value);
        expect(after.chapter6Done).toEqual(['c6p1', 'c6p2', 'c6p3', 'c6p4']);
        await expect(page.getByTestId('back-daily')).toBeDisabled();
        await expect(page.getByTestId('back-leftovers-sub')).toContainText(lang === 'nl' ? 'klaar' : 'done');
        // and three monsters of its own making, one of every size
        expect(await playWorkshop(page, (e) => e)).toBe(3);
        // and up the Ink Tower: thirty floors go through every kind of sum it has
        expect(await playTower(page, (e) => e, 30)).toBeGreaterThanOrEqual(30);
        // and Stip's homework: three sheets, each slip found at the first tap
        expect(await playHomework(page, (e) => e)).toBe(3);
        if (lang === 'nl') {
          // the music played all the way, and every colour won back brought its instrument
          const music = await page.evaluate(() => ({
            ...(window.__cs as unknown as { music: { on: boolean; layers: number; scheduled: number } })
              .music,
          }));
          expect(music).toMatchObject({ on: true, layers: 6 });
          expect(music.scheduled).toBeGreaterThan(0);
        } else {
          // switched off on the cover, it stayed off to the last page
          expect(
            await page.evaluate(() => (window.__cs as unknown as { music: { on: boolean } }).music.on),
          ).toBe(false);
        }
      }
      expect(errors).toEqual([]);
    });
  }

  test('often wrong: hints, small steps and shown answers never leave the player stuck', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    await speedUp(page);
    // every third number is off by one, every seventh is wildly off
    const wrongly = (e: number, n: number): number => (n % 7 === 6 ? e * 9 + 50 : n % 3 === 2 ? e + 1 : e);
    const played = await playChapters(page, wrongly);
    expect(story(played)).toEqual(releasedPages());
    const now = await page.evaluate(() => window.__cs.game.story.value);
    expect(now.done).toContain(`c${closed - 1}boss`);
    if (closed > 5) {
      expect(now.ended).toBe(true);
      expect(await playBackPages(page, wrongly)).toBe(5);
      expect(await playWorkshop(page, wrongly)).toBe(3);
      // a climber who is often wrong comes down soon, and lands
      expect(await playTower(page, wrongly, 30)).toBeGreaterThanOrEqual(0);
      // taps on lines that are right, wrong numbers, numbers shown: every sheet still ends right
      expect(await playHomework(page, wrongly, 4)).toBe(4);
    }
    expect(errors).toEqual([]);
  });
});
