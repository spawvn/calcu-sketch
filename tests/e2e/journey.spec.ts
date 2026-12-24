import { expect, type Page, test } from '@playwright/test';
import { placesOf } from '../../src/content/journeys';
import { RELEASED } from '../../src/content/release';
import { open, playPage, screenName, settle, speedUp } from './helpers';

/** Everything that goes wrong on the page while a test runs. */
function problems(page: Page): string[] {
  const seen: string[] = [];
  page.on('pageerror', (e) => seen.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') seen.push(m.text());
  });
  return seen;
}

test.describe('the maths journey', () => {
  test('the cover has no door to it while no line is released', async ({ page }) => {
    test.skip(RELEASED.lines.length > 0, 'the journey is released');
    await open(page);
    await expect(page.getByTestId('door-adventure')).toBeVisible();
    await expect(page.getByTestId('door-journey')).toHaveCount(0);
  });

  test('a released line is there without the debug switch, and its pages open one after another', async ({
    page,
  }) => {
    test.skip(RELEASED.lines.length === 0, 'no line is released yet');
    const wrong = problems(page);
    await open(page);
    // until a group is picked, Stip points the journey out
    await expect(page.getByTestId('cover-line')).toContainText('Rekenreis');
    await page.getByTestId('door-journey').click();
    await page.getByTestId('group-8').click();
    await expect(page.getByTestId('journey')).toBeVisible();
    for (const place of placesOf(8))
      await expect(page.getByTestId(`place-${place.line}`)).toHaveCount(
        RELEASED.lines.includes(place.line) ? 1 : 0,
      );

    const place = placesOf(8).find((p) => RELEASED.lines.includes(p.line));
    if (!place) throw new Error('group 8 has no released line');
    const [first, second] = place.pages;
    if (!first || !second) throw new Error('a place has at least two pages');
    await page.getByTestId(`place-${place.line}`).click();
    await expect(page.getByTestId(`page-${first.id}`)).toBeEnabled();
    await expect(page.getByTestId(`page-${second.id}`)).toBeDisabled();
    await page.getByTestId('place-next').click();
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    await playPage(page);
    await speedUp(page, 1);
    await page.getByTestId('play-next').click();
    await expect(page.getByTestId(`page-${second.id}`)).toBeEnabled();

    // with a group picked, Stip says hello on the cover as before
    await page.evaluate(() => window.__cs.go({ name: 'cover' }));
    await expect(page.getByTestId('cover-line')).toContainText('Welke deur');
    expect(wrong).toEqual([]);
  });

  test('a group is chosen, a page is played, and the next one opens', async ({ page }) => {
    const wrong = problems(page);
    await open(page, './?debug');
    await page.getByTestId('door-journey').click();
    await expect(page.getByTestId('group-picker')).toBeVisible();
    await page.getByTestId('group-7').click();
    await expect(page.getByTestId('journey')).toBeVisible();
    // group 7 has every line, percentages too
    for (const place of placesOf(7)) await expect(page.getByTestId(`place-${place.line}`)).toBeVisible();

    const place = placesOf(7).find((p) => p.line === 'percent');
    if (!place) throw new Error('group 7 has no percentages');
    const [first, second] = place.pages;
    if (!first || !second) throw new Error('a place has at least two pages');
    await page.getByTestId('place-percent').click();
    await expect(page.getByTestId('place')).toBeVisible();
    await expect(page.getByTestId(`page-${first.id}`)).toBeEnabled();
    await expect(page.getByTestId(`page-${second.id}`)).toBeDisabled();

    await page.getByTestId('place-next').click();
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    expect(await playPage(page)).toBeGreaterThan(5);
    await speedUp(page, 1);
    await page.getByTestId('play-next').click();
    await expect(page.getByTestId('place')).toBeVisible();
    await expect(page.getByTestId(`page-${second.id}`)).toBeEnabled();
    await expect(page.getByTestId(`page-${first.id}`).locator('[data-stars]')).toHaveAttribute(
      'data-stars',
      '3',
    );

    // the group and what was done are still there after the game is opened again
    await page.reload();
    await settle(page);
    await page.getByTestId('door-journey').click();
    await expect(page.getByTestId('journey')).toBeVisible();
    await expect(page.getByTestId('place-percent-sub')).toContainText('1');

    // another group has pages of its own, and coming back finds the first group as it was
    await page.getByTestId('journey-switch').click();
    await page.getByTestId('group-6').click();
    await expect(page.getByTestId('journey')).toBeVisible();
    await expect(page.getByTestId('place-percent')).toHaveCount(0);
    await page.getByTestId('journey-switch').click();
    await page.getByTestId('group-7').click();
    await expect(page.getByTestId('place-percent-sub')).toContainText('1');

    // the page for grown-ups shows it: one page of the percentages with its three stars, and what went well
    await page.evaluate(() => window.__cs.go({ name: 'parent' }));
    await expect(page.getByTestId('journey-total')).toContainText(/: 1 .*: 3 /);
    const row = page.locator(`[data-testid="journey-places"] [data-place="${place.id}"]`);
    await expect(row).toHaveAttribute('data-status', 'learning');
    await expect(row).toContainText(`1 van ${place.pages.length}`);
    await expect(page.locator('[data-testid="journey-places"] [data-status="notStarted"]')).toHaveCount(
      placesOf(7).length - 1,
    );
    // the script answers faster than anyone can read, which the game takes for guessing: the page's own
    // skill is listed as hard, with how many of its sums were right at once
    const own = first.skills?.own[0]?.skill;
    await expect(page.locator(`[data-testid="journey-hard"] [data-skill="${own}"]`)).toContainText(' 0 ');
    // in another group the page says where else was played
    await page.getByTestId('set-group-6').click();
    await expect(page.getByTestId('journey-none')).toBeVisible();
    await expect(page.getByTestId('journey-other-7')).toContainText('1');
    await page.getByTestId('set-group-7').click();
    await expect(page.getByTestId('journey-total')).toBeVisible();
    expect(wrong).toEqual([]);
  });

  test('a decimal answer is typed with the comma key', async ({ page }) => {
    const wrong = problems(page);
    await open(page, './?debug');
    await page.evaluate(() => window.__cs.go({ name: 'play', page: 'g6-dec-money' }));
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    let decimals = 0;
    const typed = await playPage(page, (expected) => {
      if (!Number.isInteger(expected)) decimals++;
      return expected;
    });
    expect(typed).toBeGreaterThan(5);
    expect(decimals).toBeGreaterThan(0);
    expect(wrong).toEqual([]);
  });

  test('every picture of every skill is drawn without a fault', async ({ page }) => {
    const wrong = problems(page);
    await open(page, './?debug&screen=gallery&fill=0');
    await expect(page.getByTestId('gallery')).toBeVisible();
    // every sheet, with none, half and all of its numbers filled in, each drawn for two frames
    const sheets = await page.evaluate(async () => {
      const scene = window.__cs.showing.value?.scene as unknown as {
        list: unknown[];
        from: { value: number };
        fill: { value: number };
        build(): void;
      };
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      let n = 0;
      for (let fill = 0; fill < 3; fill++) {
        scene.fill.value = fill;
        for (let from = 0; from < scene.list.length; from += 6) {
          scene.from.value = from;
          scene.build();
          await frame();
          n++;
        }
      }
      return n;
    });
    expect(sheets).toBeGreaterThan(60);
    expect(wrong).toEqual([]);
  });
});
