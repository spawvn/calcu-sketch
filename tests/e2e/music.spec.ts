import { expect, type Page, test } from '@playwright/test';
import { open, screenName, settle, typeAnswer, untilReady, watchErrors } from './helpers';

interface Music {
  on: boolean;
  layers: number;
  scheduled: number;
}

/** What the music is doing: whether it is on, how many instruments play, how many notes it has handed out. */
const music = (page: Page): Promise<Music> =>
  page.evaluate(() => ({ ...(window.__cs as unknown as { music: Music }).music }));

/** The story as far as the boss of a chapter: every boss before it has given its colour back. */
const winColours = (page: Page, chapters: number): Promise<void> =>
  page.evaluate((chapters) => {
    const g = window.__cs.game;
    const done = ['p0'];
    for (let c = 1; c <= chapters; c++)
      for (const p of ['p1', 'p2', 'p3', 'p4', 'boss']) done.push(`c${c}${p}`);
    g.story.value = { ...g.story.value, done };
  }, chapters);

test.describe('the music', () => {
  test('is off until a grown-up switches it on; then it gains an instrument with every colour, and stays as it was set', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    expect(await music(page)).toEqual({ on: false, layers: 1, scheduled: 0 });

    // playing does not start it
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    await page.evaluate(() => window.__cs.go({ name: 'play', page: 'c1p1' }));
    await expect.poll(() => screenName(page)).toBe('play');
    const st = await untilReady(page);
    await typeAnswer(page, st.expected as number);
    await untilReady(page);
    expect((await music(page)).scheduled).toBe(0);

    // the switch is on the page for grown-ups, with a line that says why it is off
    await page.evaluate(() => window.__cs.go({ name: 'parent' }));
    const button = page.getByTestId('set-music');
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('music-why')).toContainText('geluisterd');
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await music(page)).scheduled).toBeGreaterThan(0);
    expect(await music(page)).toMatchObject({ on: true, layers: 1 });

    // every colour won back brings one more instrument in, up to six
    await winColours(page, 1);
    await expect.poll(async () => (await music(page)).layers).toBe(2);
    await winColours(page, 3);
    await expect.poll(async () => (await music(page)).layers).toBe(4);
    await winColours(page, 5);
    await expect.poll(async () => (await music(page)).layers).toBe(6);

    // switched off, not one more note is handed out
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    const before = await music(page);
    expect(before.on).toBe(false);
    await page.waitForTimeout(700);
    expect((await music(page)).scheduled).toBe(before.scheduled);

    // it stays as it was set: on again, the game closed and opened
    await button.click();
    await expect
      .poll(() => page.evaluate(() => window.__cs.settings.value as unknown as { music: boolean }))
      .toMatchObject({ music: true });
    await page.waitForTimeout(300);
    await page.reload();
    await settle(page);
    const after = await music(page);
    expect(after.on).toBe(true);
    // no sound starts before the first touch
    expect(after.scheduled).toBe(0);
    await page.mouse.click(4, 4);
    await expect.poll(async () => (await music(page)).scheduled).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
});
