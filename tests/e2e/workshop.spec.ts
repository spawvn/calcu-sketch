import { expect, type Page, test } from '@playwright/test';
import { lineOf, mouseStroke, open, playPage, screenName, speedUp, untilReady, watchErrors } from './helpers';

/** The story as it stands after the Evil Eraser: every page done, nothing next. */
const endTheStory = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const g = window.__cs.game;
    const done = ['p0'];
    for (let c = 1; c <= 5; c++) for (const p of ['p1', 'p2', 'p3', 'p4', 'boss']) done.push(`c${c}${p}`);
    g.story.value = { ...g.story.value, ended: true, next: null, done };
  });

/** The monsters as the store has them. */
const monsters = (page: Page): Promise<{ id: string; alive: boolean; marks: number }[]> =>
  page.evaluate(async () => {
    const all = (await window.__cs.store?.listDrawings()) ?? [];
    return all
      .filter((d) => d.kind === 'monster')
      .map((d) => ({ id: d.id, alive: !!d.alive, marks: d.marks.length }));
  });

/** What the play page shows of the monster, its cake, the ones at the plates, and its sum. */
const foe = (page: Page) =>
  page.evaluate(() => {
    const s = window.__cs.showing.value?.scene as unknown as {
      foe: { size: number; y: number; drawing: { id: string } } | null;
      cut: { food: string; rubber: boolean; seats: { eater: { drawing: { id: string } } }[] };
      card: { value: { problem: string } | null };
    };
    return {
      id: s.foe?.drawing.id ?? '',
      size: s.foe?.size ?? 0,
      y: s.foe?.y ?? 0,
      sum: s.card.value?.problem ?? '',
      food: s.cut.rubber ? 'rubber' : s.cut.food,
      eaters: [...new Set(s.cut.seats.map((b) => b.eater.drawing.id))],
    };
  });

async function drawMonster(page: Page): Promise<void> {
  await page.getByTestId('workshop-draw').click();
  await expect.poll(() => screenName(page)).toBe('studio');
  await expect(page.getByTestId('studio-prompt')).toContainText('monster');
  await mouseStroke(page, lineOf(300, 300, 700, 320));
  await mouseStroke(page, lineOf(700, 320, 660, 700));
  await mouseStroke(page, lineOf(660, 700, 320, 680));
  await mouseStroke(page, lineOf(320, 680, 300, 300));
  await page.getByTestId('done').click();
  await expect.poll(() => screenName(page)).toBe('workshop');
}

test.describe('the Monster Workshop', () => {
  test('waits for the end of the story', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.getByTestId('door-back').click();
    await expect.poll(() => screenName(page)).toBe('back');
    await expect(page.getByTestId('back-workshop')).toBeDisabled();
    await expect(page.getByTestId('back-workshop-sub')).toContainText('Na het verhaal');
    expect(errors).toEqual([]);
  });

  test('a monster is drawn, its cake is given a size and shared out, and the monster is tamed', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const errors = watchErrors(page);
    await open(page);
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    await endTheStory(page);
    await page.getByTestId('door-back').click();
    await expect(page.getByTestId('back-workshop-sub')).toContainText('Teken een monster');
    await page.getByTestId('back-workshop').click();
    await expect.poll(() => screenName(page)).toBe('workshop');

    // an empty bench: nothing to take on yet
    await expect(page.getByTestId('workshop-line')).toContainText('Welkom');
    for (const size of ['small', 'big', 'giant'])
      await expect(page.getByTestId(`workshop-${size}`)).toBeDisabled();

    // a look into the studio without drawing leaves no monster behind
    await page.getByTestId('workshop-draw').click();
    await expect.poll(() => screenName(page)).toBe('studio');
    await page.getByTestId('done').click();
    await expect.poll(() => screenName(page)).toBe('workshop');
    expect(await monsters(page)).toEqual([]);
    await expect(page.getByTestId('workshop-big')).toBeDisabled();

    await drawMonster(page);
    await expect(page.getByTestId('workshop-line')).toContainText('Wat een monster');
    await expect.poll(async () => (await monsters(page)).length).toBe(1);
    const [made] = await monsters(page);
    expect(made).toMatchObject({ alive: false, marks: 4 });

    // taken on and left in the middle: it is back on the bench, as wild as before
    await page.getByTestId('workshop-big').click();
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    await untilReady(page);
    const start = await foe(page);
    expect(start.id).toBe(made?.id);
    expect(start.sum).toContain(':');
    // what is cut is a cake, and the ones at the plates are the monster's own family
    expect(start.food).toBe('cake');
    expect(start.eaters).toEqual([made?.id]);
    await page.getByTestId('play-leave').click();
    await expect.poll(() => screenName(page)).toBe('workshop');
    await expect(page.getByTestId('workshop-line')).toContainText('Wat een monster');
    expect((await monsters(page))[0]).toMatchObject({ alive: false });

    // taken on again and its cake shared out: the monster stays as big as it was drawn, and is tamed with
    // the last answer
    await page.getByTestId('workshop-big').click();
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    await untilReady(page);
    const before = (await foe(page)).size;
    const answers = await playPage(page);
    expect(answers).toBeGreaterThan(2);
    const after = await foe(page);
    expect(after.y).toBeGreaterThan(600);
    expect(before).toBeGreaterThan(100);
    expect(after.size).toBeGreaterThanOrEqual(before);
    await expect.poll(async () => (await monsters(page))[0]?.alive).toBe(true);
    await expect(page.getByTestId('play-next')).toContainText('werkplaats');
    await page.getByTestId('play-next').click();
    await expect.poll(() => screenName(page)).toBe('workshop');
    await expect(page.getByTestId('workshop-line')).toContainText('Getemd');
    // the bench is free for the next one
    await expect(page.getByTestId('workshop-big')).toBeDisabled();

    // the back pages count it, and it lives in the Creature Club
    await page.getByTestId('back').click();
    await expect.poll(() => screenName(page)).toBe('back');
    await expect(page.getByTestId('back-workshop-sub')).toContainText('1');
    await page.getByTestId('back-club').click();
    await expect.poll(() => screenName(page)).toBe('club');
    const members = await page.evaluate(() => {
      const s = window.__cs.showing.value?.scene as unknown as {
        members: { l: { drawing: { id: string } } }[];
      };
      return s.members.map((m) => m.l.drawing.id);
    });
    expect(members).toEqual([made?.id]);

    // a second monster is a new drawing: the first one is not drawn over
    await page.getByTestId('back').click();
    await page.getByTestId('back-workshop').click();
    await expect(page.getByTestId('workshop-line')).toContainText('leeg');
    await drawMonster(page);
    const all = await monsters(page);
    expect(all).toHaveLength(2);
    expect(all.filter((m) => m.alive)).toHaveLength(1);
    expect(errors).toEqual([]);
  });
});
