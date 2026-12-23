import { expect, type Page, test } from '@playwright/test';
import { open, playPage, screenName, speedUp, watchErrors } from './helpers';

const toParent = async (page: Page): Promise<void> => {
  await page.evaluate(() => window.__cs.go({ name: 'parent' }));
  await expect(page.getByTestId('parent')).toBeVisible();
};

const story = (page: Page) => page.evaluate(() => window.__cs.game.story.value);
const settings = (page: Page) => page.evaluate(() => window.__cs.settings.value);

test.describe('the grown-ups page', () => {
  test('shows what was played: this week, the ladder, the grid with a fact and its history', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    await toParent(page);
    await expect(page.getByTestId('week-pages')).toContainText('0');
    await expect(page.locator('[data-skill=tables]')).toHaveAttribute('data-status', 'notStarted');
    await expect(page.getByTestId('tricky')).toContainText('niets lastig');

    // one page of the Polder, with a wrong first try at the first few sums (a sum with 1 or 10 is not tracked)
    await page.evaluate(() => window.__cs.go({ name: 'play', page: 'c1p1' }));
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    await playPage(page, (e, n) => (n < 12 && n % 2 === 0 ? e + 1 : e));
    await page.getByTestId('play-next').click();

    await toParent(page);
    await expect(page.getByTestId('week-pages')).toContainText('1');
    await expect(page.getByTestId('week-answers')).toContainText('%');
    await expect(page.locator('[data-skill=tables]')).toHaveAttribute('data-status', 'learning');
    // the fact that was missed is tricky now, and its cell tells its history
    const tricky = page.getByTestId('tricky').locator('li').first();
    await expect(tricky).toContainText('×');
    const [a, b] = ((await tricky.locator('.num').textContent()) ?? '').split(' × ').map(Number);
    await page.getByTestId(`cell-${a}-${b}`).click();
    await expect(page.getByTestId('cell-detail')).toContainText(
      `${a} × ${b} = ${(a as number) * (b as number)}`,
    );
    await expect(page.getByTestId('cell-detail')).toContainText('niet goed');
    await page.getByTestId('cell-1-1').click();
    await expect(page.getByTestId('cell-detail')).toContainText('niet bijgehouden');
    expect(errors).toEqual([]);
  });

  test('settings: the left-handed layout, calm mode, notation, the voice, practice choices', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    await toParent(page);
    const side = () =>
      page.evaluate(() => {
        const l = window.__cs.stage.layout;
        return l.panel.x < l.page.x ? 'left' : 'right';
      });
    expect(await side()).toBe('right');
    await page.getByTestId('set-left').click();
    expect(await side()).toBe('left');
    await page.getByTestId('set-calm').click();
    await page.getByTestId('set-notation').click();
    await page.getByTestId('set-rate-0.85').click();
    await page.getByTestId('set-yawn-0').click();
    expect(await settings(page)).toMatchObject({
      leftHanded: true,
      calm: true,
      notation: false,
      voiceRate: 0.85,
      yawnAfter: 0,
    });

    // a table the player knows, and a table to practise first
    await page.getByTestId('know-5').click();
    await expect(page.getByTestId('know-5')).toBeDisabled();
    await page.getByTestId('cell-5-7').click();
    await expect(page.getByTestId('cell-detail')).toContainText('telt als bekend');
    await page.getByTestId('focus-7').click();
    await page.getByTestId('focus-8').click();
    await page.getByTestId('focus-7').click();
    expect(await page.evaluate(() => window.__cs.game.learner.value.focusTables)).toEqual([8]);

    // the Leftovers can be opened before the story has ended
    await page.getByTestId('set-leftovers').click();
    expect((await story(page)).chapter6Early).toBe(true);
    await page.evaluate(() => window.__cs.go({ name: 'back' }));
    await expect(page.getByTestId('back-leftovers')).toBeEnabled();
    await expect(page.getByTestId('back-daily')).toBeDisabled();

    // it is all still there after the game is closed and opened again
    await page.reload();
    await expect.poll(() => page.evaluate(() => window.__cs?.ready === true)).toBe(true);
    expect(await settings(page)).toMatchObject({
      leftHanded: true,
      calm: true,
      notation: false,
      voiceRate: 0.85,
    });
    expect(await side()).toBe('left');
    expect(await page.evaluate(() => window.__cs.game.learner.value.focusTables)).toEqual([8]);
    expect(errors).toEqual([]);
  });

  test('chapter unlock moves the story; start over keeps a copy that can be put back', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page);
    await toParent(page);
    const before = (await story(page)).next;

    await page.getByTestId('unlock-3').click();
    await expect(page.getByTestId('sure')).toContainText('De Kaasbergen');
    await page.getByTestId('sure-cancel').click();
    expect((await story(page)).next).toBe(before);
    await page.getByTestId('unlock-3').click();
    await page.getByTestId('sure-yes').click();
    await expect(page.getByTestId('story-note')).toContainText('De Kaasbergen');
    expect((await story(page)).next).toBe('c3p1');
    // the map opens the page the story now stands at
    await page.evaluate(() => window.__cs.go({ name: 'map' }));
    await expect(page.getByTestId('map-next')).toHaveAttribute('data-page', 'c3p1');

    await toParent(page);
    await page.getByTestId('start-over').click();
    await expect(page.getByTestId('sure')).toContainText('tekening');
    await page.getByTestId('sure-yes').click();
    await expect(page.getByTestId('story-note')).toContainText('begin');
    // the first ten minutes are behind the player: the story starts at the Polder again
    expect((await story(page)).next).toBe('c1p1');
    expect((await story(page)).done).toEqual(['p0']);

    // what was there before is kept, and can be put back
    const copy = page.getByTestId('kept').locator('li').first();
    await expect(copy).toContainText('opnieuw beginnen');
    // starting over a game that was only just started over keeps no second copy: the first holds the real game
    await page.getByTestId('start-over').click();
    await page.getByTestId('sure-yes').click();
    await expect(page.getByTestId('story-note')).toContainText('begin');
    await expect(page.getByTestId('kept').locator('li')).toHaveCount(1);
    await copy.getByRole('button').nth(1).click();
    await expect(page.getByTestId('kept-ask')).toContainText('kopie');
    // a start-over keeps every drawing, so its copy says that putting it back does too
    await expect(page.getByTestId('kept-ask')).toContainText('blijven');
    await page.getByTestId('undo-yes').click();
    await expect.poll(async () => (await story(page)).next).toBe('c3p1');
    expect(errors).toEqual([]);
  });

  test('the speed test counts frames; a backup that is due shows on the cover and here', async ({ page }) => {
    const errors = watchErrors(page);
    await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'canShare', { value: () => false, configurable: true });
    });
    await open(page, './?debug');
    await page.evaluate(() => window.__cs.go({ name: 'speed', ms: 1500 }));
    await expect(page.getByTestId('speed-line')).toContainText('100', { timeout: 15_000 });
    await page.getByTestId('back').click();
    await expect(page.getByTestId('speed-last')).toContainText('100');

    // no backup for fifteen days
    await expect(page.getByTestId('backup-due')).toHaveCount(0);
    await page.evaluate(() => window.__cs.store?.setMeta('lastBackup', Date.now() - 15 * 86_400_000));
    await page.reload();
    await expect.poll(() => page.evaluate(() => window.__cs?.ready === true)).toBe(true);
    await page.evaluate(() => window.__cs.go({ name: 'cover' }));
    await expect(page.locator('.parent-door')).toHaveAttribute('data-due', 'true');
    await toParent(page);
    await expect(page.getByTestId('backup-due')).toBeVisible();
    const download = page.waitForEvent('download');
    await page.getByTestId('backup-export').click();
    await download;
    await expect(page.getByTestId('backup-due')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
