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
  test('plays from the start of a new game, from the first touch on; it gains an instrument with every colour, and stays as it was set', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    // a new game has it on, and no sound starts before the first touch
    expect(await music(page)).toEqual({ on: true, layers: 1, scheduled: 0 });
    await page.mouse.click(4, 4);
    await expect.poll(async () => (await music(page)).scheduled).toBeGreaterThan(0);

    // a switch is on the page for grown-ups, with a line that says where the other one is
    await page.evaluate(() => window.__cs.go({ name: 'parent' }));
    const button = page.getByTestId('set-music');
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('music-why')).toContainText('Een nieuw spel begint ermee aan');
    await expect(page.getByTestId('music-why')).toContainText('muzieknoot op de kaft');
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

    // it stays as it was set. Off: the game closed and opened, and playing a page does not start it
    await expect
      .poll(() => page.evaluate(() => window.__cs.settings.value as unknown as { music: boolean }))
      .toMatchObject({ music: false });
    await page.waitForTimeout(300);
    await page.reload();
    await settle(page);
    expect(await music(page)).toMatchObject({ on: false, scheduled: 0 });
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    await page.evaluate(() => window.__cs.go({ name: 'play', page: 'c1p1' }));
    await expect.poll(() => screenName(page)).toBe('play');
    const st = await untilReady(page);
    await typeAnswer(page, st.expected as number);
    await untilReady(page);
    expect(await music(page)).toMatchObject({ on: false, scheduled: 0 });

    // and on again: the game closed and opened once more
    await page.evaluate(() => window.__cs.go({ name: 'parent' }));
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await music(page)).scheduled).toBeGreaterThan(0);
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

  test('the note on the cover switches it off and on with one tap, and the page for grown-ups shows the same', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    const note = page.getByTestId('music-toggle');
    await expect(note).toHaveAttribute('aria-pressed', 'true');
    await expect(note).toHaveAttribute('aria-label', 'Muziek aan of uit');

    // one tap and it is off: not one more note is handed out
    await note.click();
    await expect(note).toHaveAttribute('aria-pressed', 'false');
    const before = await music(page);
    expect(before.on).toBe(false);
    await page.waitForTimeout(700);
    expect((await music(page)).scheduled).toBe(before.scheduled);

    // the page for grown-ups shows the same switch
    await page.evaluate(() => window.__cs.go({ name: 'parent' }));
    await expect(page.getByTestId('set-music')).toHaveAttribute('aria-pressed', 'false');

    // it is kept: the game closed and opened, the note is still off and a touch starts nothing
    await expect
      .poll(() => page.evaluate(() => window.__cs.settings.value as unknown as { music: boolean }))
      .toMatchObject({ music: false });
    await page.waitForTimeout(300);
    await page.reload();
    await settle(page);
    await expect(note).toHaveAttribute('aria-pressed', 'false');
    await page.mouse.click(4, 4);
    await page.waitForTimeout(500);
    expect(await music(page)).toMatchObject({ on: false, scheduled: 0 });

    // on again with one tap, and it plays
    await note.click();
    await expect(note).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await music(page)).scheduled).toBeGreaterThan(0);
    expect((await music(page)).on).toBe(true);

    // the note as the very first touch after the game opens: switched off and on again, it plays
    await expect
      .poll(() => page.evaluate(() => window.__cs.settings.value as unknown as { music: boolean }))
      .toMatchObject({ music: true });
    await page.waitForTimeout(300);
    await page.reload();
    await settle(page);
    await expect(note).toHaveAttribute('aria-pressed', 'true');
    expect(await music(page)).toMatchObject({ on: true, scheduled: 0 });
    await note.click();
    await expect(note).toHaveAttribute('aria-pressed', 'false');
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

test.describe('the music, in a Safari tab on an iPad', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });

  test('waits while the page about installing is read, and begins with the game', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('./');
    await page.waitForFunction(() => window.__cs?.ready === true && window.__cs.showing.value !== null);
    await expect(page.getByTestId('install')).toBeVisible();
    // touching that page starts no tune
    await page.getByTestId('install-lang-en').click();
    await page.getByTestId('install-lang-nl').click();
    await page.waitForTimeout(500);
    expect(await music(page)).toMatchObject({ on: false, scheduled: 0 });
    // the game itself begins with it
    await page.getByTestId('install-look').click();
    await expect.poll(() => screenName(page)).toBe('lang');
    await expect.poll(async () => (await music(page)).scheduled).toBeGreaterThan(0);
    expect((await music(page)).on).toBe(true);
    expect(errors).toEqual([]);
  });
});
