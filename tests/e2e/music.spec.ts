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
  test('is off until someone switches it on; then it gains an instrument with every colour, and stays as it was set', async ({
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

    // a switch is on the page for grown-ups, with a line that says where the other one is
    await page.evaluate(() => window.__cs.go({ name: 'parent' }));
    const button = page.getByTestId('set-music');
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('music-why')).toContainText('muzieknoot op de kaft');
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

  test('the note on the cover switches it on and off with one tap, and the page for grown-ups shows the same', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    const note = page.getByTestId('music-toggle');
    await expect(note).toHaveAttribute('aria-pressed', 'false');
    await expect(note).toHaveAttribute('aria-label', 'Muziek aan of uit');

    // one tap and it plays: the tap is the touch a browser waits for
    await note.click();
    await expect(note).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await music(page)).scheduled).toBeGreaterThan(0);
    expect((await music(page)).on).toBe(true);

    // the page for grown-ups shows the same switch
    await page.evaluate(() => window.__cs.go({ name: 'parent' }));
    await expect(page.getByTestId('set-music')).toHaveAttribute('aria-pressed', 'true');

    // it is kept: the game closed and opened, the note is still on
    await expect
      .poll(() => page.evaluate(() => window.__cs.settings.value as unknown as { music: boolean }))
      .toMatchObject({ music: true });
    await page.waitForTimeout(300);
    await page.reload();
    await settle(page);
    await expect(note).toHaveAttribute('aria-pressed', 'true');

    // off again with one tap: not one more note is handed out
    await note.click();
    await expect(note).toHaveAttribute('aria-pressed', 'false');
    const before = await music(page);
    expect(before.on).toBe(false);
    await page.waitForTimeout(700);
    expect((await music(page)).scheduled).toBe(before.scheduled);

    // the note as the very first touch after the game opens: that one tap is enough for it to play
    await expect
      .poll(() => page.evaluate(() => window.__cs.settings.value as unknown as { music: boolean }))
      .toMatchObject({ music: false });
    await page.waitForTimeout(300);
    await page.reload();
    await settle(page);
    expect(await music(page)).toMatchObject({ on: false, scheduled: 0 });
    await note.click();
    await expect(note).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await music(page)).scheduled).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  test('the note on the cover has room of its own, lying and standing', async ({ page }) => {
    await open(page);
    // the cover at its fullest: the buttons for the journey and the back pages are there too
    await expect(page.getByTestId('door-back')).toBeVisible();
    for (const size of [
      { width: 1180, height: 820 },
      { width: 820, height: 1180 },
      { width: 1024, height: 768 },
      { width: 768, height: 1024 },
    ]) {
      await page.setViewportSize(size);
      await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(size.width);
      const note = await page.getByTestId('music-toggle').boundingBox();
      expect(note, 'the note is on the cover').not.toBeNull();
      if (!note) continue;
      expect(note.x).toBeGreaterThanOrEqual(0);
      expect(note.y + note.height).toBeLessThanOrEqual(size.height);
      // big enough for a finger
      expect(Math.min(note.width, note.height)).toBeGreaterThanOrEqual(44);
      for (const id of [
        'parent-door',
        'door-journey',
        'door-back',
        'cover-line',
        'door-adventure',
        'door-pages',
      ]) {
        const other = page.getByTestId(id);
        if ((await other.count()) === 0) continue;
        const b = await other.boundingBox();
        if (!b) continue;
        const apart =
          note.x + note.width <= b.x ||
          b.x + b.width <= note.x ||
          note.y + note.height <= b.y ||
          b.y + b.height <= note.y;
        expect(apart, `the note and ${id} at ${size.width} x ${size.height}`).toBe(true);
      }
    }
  });
});
