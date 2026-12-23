import { expect, type Page, test } from '@playwright/test';
import { open, screenName, watchErrors } from './helpers';

/** The story as it stands after the Evil Eraser: every page done, nothing next. */
const endTheStory = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const g = window.__cs.game;
    const done = ['p0'];
    for (let c = 1; c <= 5; c++) for (const p of ['p1', 'p2', 'p3', 'p4', 'boss']) done.push(`c${c}${p}`);
    g.story.value = { ...g.story.value, ended: true, next: null, done };
  });

/** The sheet in hand, as the game holds it. */
const sheet = (page: Page) =>
  page.evaluate(() => {
    const h = window.__cs.homework.value;
    if (!h) throw new Error('no sheet');
    return {
      item: h.item,
      lines: h.lines.length,
      wrongLine: h.wrongLine,
      right: h.right,
      written: h.lines[h.wrongLine]?.written ?? 0,
      wrongPicks: h.wrongPicks,
      picked: h.picked,
      shown: h.shown,
      solved: h.solved,
    };
  });

const checked = (page: Page): Promise<number> => page.evaluate(() => window.__cs.settings.value.homeworkDone);

/** Types on the game's own keys, as a finger would. */
async function press(page: Page, keys: string | number): Promise<void> {
  for (const k of String(keys)) await page.getByTestId('numpad').locator(`[data-key="${k}"]`).click();
}
const ok = (page: Page) => page.getByTestId('numpad').locator('[data-key="ok"]').click();

async function toHomework(page: Page): Promise<void> {
  await page.getByTestId('door-back').click();
  await expect.poll(() => screenName(page)).toBe('back');
  await page.getByTestId('back-homework').click();
  await expect.poll(() => screenName(page)).toBe('homework');
  await expect(page.getByTestId('homework')).toBeVisible();
}

test.describe("Stip's homework", () => {
  test('waits for the end of the story', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.getByTestId('door-back').click();
    await expect.poll(() => screenName(page)).toBe('back');
    await expect(page.getByTestId('back-homework')).toBeDisabled();
    await expect(page.getByTestId('back-homework-sub')).toContainText('Na het verhaal');
    expect(errors).toEqual([]);
  });

  test('a sheet: a line that is right, the line that is wrong, a wrong number, the right one', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    await endTheStory(page);
    await page.getByTestId('door-back').click();
    await expect(page.getByTestId('back-homework-sub')).toContainText('Vind jij hem?');
    await page.getByTestId('back-homework').click();
    await expect.poll(() => screenName(page)).toBe('homework');

    const first = await sheet(page);
    await expect(page.getByTestId('caption')).toContainText('gedeeld door');
    await expect(page.getByTestId('hw-note')).toHaveText('1 fout!');
    await expect(page.getByTestId('hw-sum')).toContainText('= ?');
    // every line of the working is on the sheet, and nothing can be typed before a line is found
    await expect(page.locator('.hw-line')).toHaveCount(first.lines);
    await expect(page.getByTestId('numpad').locator('[data-key="5"]')).toBeDisabled();

    // a line that is right: Stip says why, the line gets its tick and is not asked about again
    const other = first.wrongLine === 0 ? 1 : 0;
    await page.getByTestId(`hw-line-${other}`).click();
    await expect(page.getByTestId(`hw-line-${other}`)).toHaveClass(/ticked/);
    await expect(page.getByTestId(`hw-line-${other}`)).toBeDisabled();
    await expect(page.getByTestId('caption')).toContainText('klopt');
    expect(await sheet(page)).toMatchObject({ wrongPicks: 1, picked: null });

    // the line that is wrong: it is marked, and its number is asked for
    await page.getByTestId(`hw-line-${first.wrongLine}`).click();
    await expect(page.getByTestId('homework')).toHaveAttribute('data-picked', String(first.wrongLine));
    await expect(page.getByTestId(`hw-line-${first.wrongLine}`)).toHaveClass(/picked/);
    await expect(page.getByTestId(`hw-line-${first.wrongLine}`).locator('s')).toHaveText(
      String(first.written),
    );
    await expect(page.getByTestId('caption')).toContainText('Gevonden');
    await expect(page.getByTestId('answer')).toBeVisible();

    // what Stip wrote is not it, and neither is a number beside it
    await press(page, first.written);
    await expect(page.getByTestId('answer')).toHaveText(String(first.written));
    await ok(page);
    await expect(page.getByTestId('caption')).toContainText('is het niet');
    await expect(page.getByTestId('answer')).toHaveText('');
    expect(await checked(page)).toBe(0);

    // a wrong digit can be taken back
    await press(page, '9');
    await page.getByTestId('numpad').locator('[data-key="del"]').click();
    await expect(page.getByTestId('answer')).toHaveText('');

    await press(page, first.right);
    await ok(page);
    await expect(page.getByTestId('homework')).toHaveAttribute('data-solved', 'true');
    await expect(page.getByTestId('hw-right')).toHaveText(String(first.right));
    await expect(page.getByTestId('hw-note')).toHaveText('Goed zo!');
    await expect(page.getByTestId('hw-sum')).not.toContainText('?');
    await expect(page.getByTestId('caption')).toContainText('Nu klopt het');
    // counted at once, and the sheet is written out right down to its last line
    expect(await checked(page)).toBe(1);
    await expect(page.locator('.hw-line.fixed').first()).toBeVisible();

    // the next sheet is another sum, with nothing ticked and nothing typed
    await page.getByTestId('homework-next').click();
    await expect(page.getByTestId('homework')).toHaveAttribute('data-solved', 'false');
    const second = await sheet(page);
    expect(second.item).not.toBe(first.item);
    expect(second).toMatchObject({ picked: null, wrongPicks: 0, solved: false });
    await expect(page.locator('.hw-line.ticked')).toHaveCount(0);

    // back in the back pages the tile counts the sheet; after a reload it still does
    await page.getByTestId('back').click();
    await expect.poll(() => screenName(page)).toBe('back');
    await expect(page.getByTestId('back-homework-sub')).toContainText('Nagekeken: 1');
    await page.reload();
    await open(page);
    expect(await checked(page)).toBe(1);
    // (the test's ended story was only in memory)
    await endTheStory(page);
    await toHomework(page);
    expect((await sheet(page)).item).toBe(second.item);
    expect(errors).toEqual([]);
  });

  test('Stip points at the line after two wrong taps, and shows the number after two wrong numbers', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page, './', { lang: 'en' });
    await endTheStory(page);
    await toHomework(page);
    const h = await sheet(page);
    await expect(page.getByTestId('caption')).toContainText('divided by');
    const others = Array.from({ length: h.lines }, (_, i) => i).filter((i) => i !== h.wrongLine);
    await page.getByTestId(`hw-line-${others[0]}`).click();
    await expect(page.getByTestId(`hw-line-${others[0]}`)).toHaveClass(/ticked/);
    await page.getByTestId(`hw-line-${others[1]}`).click();
    // the second miss: Stip finds his own mistake, and asks for the number
    await expect(page.getByTestId('homework')).toHaveAttribute('data-picked', String(h.wrongLine));
    await expect(page.getByTestId('caption')).toContainText('I see it myself');
    await expect(page.getByTestId('answer')).toBeVisible();

    await press(page, h.right + 1);
    await ok(page);
    await expect(page.getByTestId('caption')).toContainText('It is not');
    await press(page, h.right + 2);
    await ok(page);
    // the second wrong number: the right one is shown, and the tick alone finishes the sheet
    await expect(page.getByTestId('caption')).toContainText(`it should say ${h.right}`);
    await expect(page.getByTestId('answer').locator('.ghost')).toHaveText(String(h.right));
    expect(await checked(page)).toBe(0);
    await ok(page);
    await expect(page.getByTestId('homework')).toHaveAttribute('data-solved', 'true');
    await expect(page.getByTestId('hw-note')).toHaveText('Well done!');
    expect(await checked(page)).toBe(1);
    expect(errors).toEqual([]);
  });
});
