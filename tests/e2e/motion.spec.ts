import { expect, type Page, test } from '@playwright/test';
import { fastForward, open, screenName, settle, typeAnswer, untilReady, watchErrors } from './helpers';

/** The names of the animations running on the first element that matches. */
const moving = (page: Page, selector: string): Promise<string> =>
  page.evaluate((selector) => {
    const el = document.querySelector(selector);
    return el ? getComputedStyle(el).animationName : 'missing';
  }, selector);

const calmClass = (page: Page): Promise<boolean> =>
  page.evaluate(() => document.documentElement.classList.contains('calm'));

/** How far a thump has the page off its place right now, in points. */
const jolt = (page: Page): Promise<number> =>
  page.evaluate(() => (window.__cs.stage as unknown as { joltNow: number }).joltNow);
/** Thumps the page and says how far that moved it in the same instant. */
const thump = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const stage = window.__cs.stage as unknown as { thump(points: number): void; joltNow: number };
    stage.thump(3);
    return stage.joltNow;
  });

async function setCalm(page: Page): Promise<void> {
  await page.evaluate(() => window.__cs.go({ name: 'parent' }));
  await expect.poll(() => screenName(page)).toBe('parent');
  await page.getByTestId('set-calm').click();
}

test.describe('little movements', () => {
  test('Stip breathes and blinks, tiles come up, a thump settles; calm mode stills all of it', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    expect(await calmClass(page)).toBe(false);
    await page.getByTestId('door-back').click();
    await expect.poll(() => screenName(page)).toBe('back');
    expect(await moving(page, '.stip-body')).toContain('stip-bob');
    expect(await moving(page, '.stip-eye')).toBe('stip-blink');
    expect(await moving(page, '.back-pages > .skb')).toBe('tile-in');
    expect(await moving(page, '[data-testid="back-line"]')).toBe('say-in');
    // a tile can be pressed while it is still coming up: the press waits for it, and lands
    await page.getByTestId('back-club').click();
    await expect.poll(() => screenName(page)).toBe('club');

    // a thump moves the page by a few points at most, and it is back in its place within a moment
    const off = await thump(page);
    expect(Math.abs(off)).toBeGreaterThan(0);
    expect(Math.abs(off)).toBeLessThanOrEqual(5);
    await fastForward(page, 400);
    expect(await jolt(page)).toBe(0);

    // calm mode: the same screens, and nothing on them moves by itself
    await setCalm(page);
    expect(await calmClass(page)).toBe(true);
    await page.evaluate(() => window.__cs.go({ name: 'back' }));
    await expect.poll(() => screenName(page)).toBe('back');
    expect(await moving(page, '.stip-body')).toBe('none');
    expect(await moving(page, '.stip-eye')).toBe('none');
    expect(await moving(page, '.back-pages > .skb')).toBe('none');
    expect(await moving(page, '[data-testid="back-line"]')).toBe('none');
    expect(await thump(page)).toBe(0);
    // and it stays calm after a reload
    await page.reload();
    await settle(page);
    expect(await calmClass(page)).toBe(true);
    expect(errors).toEqual([]);
  });

  test('on a page: a new sum lands, a right answer makes Stip hop, a wrong one makes him droop', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    await page.evaluate(() => window.__cs.go({ name: 'play', page: 'c1p1' }));
    await expect.poll(() => screenName(page)).toBe('play');
    let st = await untilReady(page);
    expect(await moving(page, '.card-in')).toBe('card-in');
    expect(await moving(page, '.stip-body')).toContain('stip-bob');

    await typeAnswer(page, st.expected as number);
    await expect(page.locator('.stip.wow')).toBeVisible();
    expect(await moving(page, '.stip-body')).toContain('stip-hop');
    st = await untilReady(page);
    // Stip is a button here (a tap asks for a hint): his breathing must not keep a finger from landing on him
    await page.getByTestId('stip').click();
    st = await untilReady(page);
    await typeAnswer(page, (st.expected as number) + 1);
    await expect(page.locator('.stip.oops')).toBeVisible();
    expect(await moving(page, '.stip-body')).toContain('stip-droop');
    await untilReady(page);
    // whatever thumped while the sum was acted out has settled
    await fastForward(page, 400);
    expect(await jolt(page)).toBe(0);
    expect(errors).toEqual([]);
  });
});
