import { expect, type Page, test } from '@playwright/test';
import { open, playPage, screenName, speedUp, watchErrors } from './helpers';

/**
 * A bot plays the story as far as the release list goes. No page may be impossible to finish, whoever plays.
 * Returns the pages it played, in order.
 */
async function playChapters(
  page: Page,
  answer: (expected: number, n: number) => number,
  lines: string[] = [],
): Promise<string[]> {
  const played: string[] = [];
  await page.getByTestId('door-adventure').click();
  await expect.poll(() => screenName(page)).toBe('map');
  for (let i = 0; i < 40; i++) {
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
    await expect.poll(() => screenName(page)).toBe('map');
    // what Stip says on the map after this page
    await expect(page.getByTestId('caption')).not.toBeEmpty();
    lines.push((await page.getByTestId('caption').textContent()) ?? '');
  }
  return played;
}

test.describe('a bot plays the released story', () => {
  test.setTimeout(240_000);

  for (const lang of ['nl', 'en'] as const) {
    test(`always right, in ${lang === 'nl' ? 'Dutch' : 'English'}: every page ends, the boss wakes, the next place waits`, async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page, './', { lang });
      await page.evaluate(() => window.__cs.setAnswerMs(2500));
      await speedUp(page);
      const lines: string[] = [];
      const played = await playChapters(page, (e) => e, lines);
      expect(played.slice(0, 5)).toEqual(['c1p1', 'c1p2', 'c1p3', 'c1p4', 'c1boss']);
      // after the third page of the day Stip yawns and suggests keeping the rest for tomorrow; it is only a suggestion
      expect(lines[2]).toContain(lang === 'nl' ? 'morgen' : 'tomorrow');
      expect(lines[0]).not.toContain(lang === 'nl' ? 'morgen' : 'tomorrow');
      const story = await page.evaluate(() => window.__cs.game.story.value);
      expect(story.done).toContain('c1boss');
      // chapter 2 is not released: the map says so and its first page cannot be entered
      expect(story.next).toBe('c2p1');
      await expect(page.getByTestId('map-next')).toHaveAttribute('data-open', 'false');
      await expect(page.getByTestId('caption')).toContainText(lang === 'nl' ? 'getekend' : 'being drawn');
      expect(errors).toEqual([]);
    });
  }

  test('often wrong: hints, small steps and shown answers never leave the player stuck', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    await speedUp(page);
    // every third number is off by one, every seventh is wildly off
    const played = await playChapters(page, (e, n) => (n % 7 === 6 ? e * 9 + 50 : n % 3 === 2 ? e + 1 : e));
    expect(played.slice(0, 5)).toEqual(['c1p1', 'c1p2', 'c1p3', 'c1p4', 'c1boss']);
    const story = await page.evaluate(() => window.__cs.game.story.value);
    expect(story.done).toContain('c1boss');
    expect(errors).toEqual([]);
  });
});
