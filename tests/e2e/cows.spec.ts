import { expect, type Page, test } from '@playwright/test';
import { fastForward, open, playPage, screenName, speedUp, untilReady, watchErrors } from './helpers';

/** Where the sum's writing and its answer box stand, from the top of the screen, once the card has come in. */
const sumLine = (page: Page) =>
  page.evaluate(async () => {
    const sum = document.querySelector('[data-testid="sum"]') as HTMLElement;
    const card = sum.closest('.card-in') as HTMLElement;
    await Promise.all(card.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => undefined)));
    const top = (el: Element) => Math.round(el.getBoundingClientRect().top * 10) / 10;
    const box = sum.querySelector('[data-testid="answer"]') as HTMLElement;
    const text = sum.firstElementChild as HTMLElement;
    return { box: top(box), text: top(text) };
  });

/** What stands on the cows' page: the spots of the sum in hand, and the herd that comes back at the end. */
const onThePage = (page: Page) =>
  page.evaluate(() => {
    const s = window.__cs.showing.value?.scene as unknown as {
      stamp: {
        seats: { x: number; y: number; row: number; turn: number | null }[];
        stamps: { turn: number | null }[];
        herd: { alpha: number; spots: { turn: number | null }[] }[];
      };
    };
    return {
      seats: s.stamp.seats.map((x) => ({ x: x.x, y: x.y, row: x.row, turn: x.turn })),
      stamps: s.stamp.stamps.map((x) => x.turn),
      herd: s.stamp.herd.map((cow) => ({ alpha: cow.alpha, spots: cow.spots.map((x) => x.turn) })),
    };
  });

const stars = (page: Page) =>
  page.evaluate(() => ({
    all: document.querySelectorAll('[data-testid="dabs"] > .star').length,
    full: document.querySelectorAll('[data-testid="dabs"] > .star.full').length,
  }));

test.describe('the cows’ page', () => {
  test('spots that lie loosely, stars that are painted, a herd at the end', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.evaluate(() => window.__cs.go({ name: 'play', page: 'c1p2' }));
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    const first = await untilReady(page);

    // an empty answer box stands where a box with a number in it stands, and so does the sum beside it
    const empty = await sumLine(page);
    await page.evaluate(() => {
      const scene = window.__cs.showing.value?.scene as unknown as { digit(d: number): void };
      scene.digit(7);
    });
    await expect(page.getByTestId('answer')).toHaveText('7');
    const typed = await sumLine(page);
    expect(typed.box).toBeCloseTo(empty.box, 0);
    expect(typed.text).toBeCloseTo(empty.text, 0);
    await page.evaluate(() => {
      const scene = window.__cs.showing.value?.scene as unknown as { del(): void };
      scene.del();
    });
    await expect(page.getByTestId('answer')).toHaveText('');

    // every sum the page plans has a star, and none is painted yet
    expect(await stars(page)).toEqual({ all: first.dabs.planned, full: 0 });
    await expect(page.getByTestId('dabs')).toHaveAttribute(
      'aria-label',
      `0 van ${first.dabs.planned} sterren`,
    );

    // a cow's spots lie flat, each turned its own way (where they lie is the unit tests' business)
    const before = await onThePage(page);
    expect(before.seats.length).toBeGreaterThan(0);
    for (const seat of before.seats) expect(seat.turn).not.toBeNull();
    if (before.seats.length > 1) {
      expect(new Set(before.seats.map((s) => (s.turn as number).toFixed(2))).size).toBeGreaterThan(1);
    }

    // the page is played to its end: all stars painted, and a herd with its spots on instead of loose spots
    await playPage(page);
    await fastForward(page, 2500);
    const end = await onThePage(page);
    expect(end.stamps).toHaveLength(0);
    expect(end.herd).toHaveLength(3);
    for (const cow of end.herd) {
      expect(cow.alpha).toBe(1);
      expect(cow.spots).toHaveLength(6);
      for (const turn of cow.spots) expect(turn).not.toBeNull();
    }
    const painted = await stars(page);
    expect(painted.full).toBe(painted.all);
    expect(errors).toEqual([]);
  });
});
