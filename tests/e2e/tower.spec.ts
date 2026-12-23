import { expect, type Page, test } from '@playwright/test';
import { open, screenName, speedUp, typeAnswer, untilReady, watchErrors } from './helpers';

/** The story as it stands after the Evil Eraser: every page done, nothing next. */
const endTheStory = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const g = window.__cs.game;
    const done = ['p0'];
    for (let c = 1; c <= 5; c++) for (const p of ['p1', 'p2', 'p3', 'p4', 'boss']) done.push(`c${c}${p}`);
    g.story.value = { ...g.story.value, ended: true, next: null, done };
  });

/** The climb as the page shows it. */
const climb = (page: Page) =>
  page.evaluate(() => {
    const s = window.__cs.showing.value?.scene as unknown as {
      towerClimb: { at: number; drops: number } | null;
      dabs: { value: { planned: number } };
    };
    return { at: s.towerClimb?.at ?? -1, drops: s.towerClimb?.drops ?? -1, dabs: s.dabs.value.planned };
  });

const best = (page: Page): Promise<number> => page.evaluate(() => window.__cs.settings.value.towerBest);

/** Right answers until this many floors are climbed. */
async function climbTo(page: Page, floors: number): Promise<void> {
  for (let n = 0; n < 200; n++) {
    const st = await untilReady(page);
    if (st.done || (await climb(page)).at >= floors) return;
    await typeAnswer(page, st.expected as number);
  }
  throw new Error('the climb did not get there');
}

/** Wrong answers until the parachute has landed. Returns how many were typed. */
async function fall(page: Page): Promise<number> {
  for (let n = 0; n < 40; n++) {
    const st = await untilReady(page);
    if (st.done) return n;
    await typeAnswer(page, (st.expected as number) + 1);
  }
  throw new Error('the climb did not end');
}

test.describe('the Ink Tower', () => {
  test('waits for the end of the story', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.getByTestId('door-back').click();
    await expect.poll(() => screenName(page)).toBe('back');
    await expect(page.getByTestId('back-tower')).toBeDisabled();
    await expect(page.getByTestId('back-tower-sub')).toContainText('Na het verhaal');
    expect(errors).toEqual([]);
  });

  test('a climb: floors, a look elsewhere, three drops, the parachute, and the record', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = watchErrors(page);
    await open(page);
    // an answer typed at once counts as a guess, and a guess costs no drop
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    await endTheStory(page);
    await page.getByTestId('door-back').click();
    await expect(page.getByTestId('back-tower-sub')).toContainText('Hoe hoog');
    await page.getByTestId('back-tower').click();
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    await untilReady(page);
    // the tower has floors and drops, and no dabs of paint
    expect(await climb(page)).toEqual({ at: 0, drops: 3, dabs: 0 });
    await expect(page.getByTestId('dabs')).toHaveAttribute('data-planned', '0');

    await climbTo(page, 3);
    expect((await climb(page)).at).toBe(3);
    // the height is kept with the floor, not with the fall
    expect(await best(page)).toBe(3);

    // a look at the back pages: the climb waits, and goes on where it was
    await page.getByTestId('play-leave').click();
    await expect.poll(() => screenName(page)).toBe('back');
    await expect(page.getByTestId('back-tower-sub')).toContainText('3');
    await page.getByTestId('back-tower').click();
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    await untilReady(page);
    expect(await climb(page)).toMatchObject({ at: 3, drops: 3 });

    // one wrong number costs one drop, and the same floor is asked again
    let st = await untilReady(page);
    await typeAnswer(page, (st.expected as number) + 1);
    st = await untilReady(page);
    expect(st.done).toBe(false);
    expect(await climb(page)).toMatchObject({ drops: 2 });

    // wrong until the drops are gone: the parachute brings the hero down, and the height is told
    const typed = await fall(page);
    expect(typed).toBeGreaterThanOrEqual(3);
    const landed = await climb(page);
    expect(landed).toMatchObject({ at: 0, drops: 0 });
    const height = await best(page);
    expect(height).toBeGreaterThanOrEqual(3);
    await expect(page.getByTestId('play-next')).toContainText('schetsboek');
    await page.getByTestId('play-next').click();
    await expect.poll(() => screenName(page)).toBe('back');
    await expect(page.getByTestId('back-line')).toContainText(`Verdieping ${height}`);
    await expect(page.getByTestId('back-tower-sub')).toContainText(`Record: verdieping ${height}`);

    // the next climb starts at the bottom with three new drops; the record stays through a reload
    await page.getByTestId('back-tower').click();
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    await untilReady(page);
    expect(await climb(page)).toMatchObject({ at: 0, drops: 3 });
    await climbTo(page, 1);
    await page.reload();
    await open(page);
    expect(await best(page)).toBe(height);
    expect(errors).toEqual([]);
  });
});
