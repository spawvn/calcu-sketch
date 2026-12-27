/** The flag, the key and the crown do what they were drawn for once their page is painted. */
import { expect, type Page, test } from '@playwright/test';
import { fastForward, open, playPage, screenName, speedUp, watchErrors } from './helpers';

const start = async (page: Page, id: string): Promise<void> => {
  await page.evaluate((p) => window.__cs.go({ name: 'play', page: p }), id);
  await expect.poll(() => screenName(page)).toBe('play');
  await speedUp(page);
};

const look = (page: Page) =>
  page.evaluate(() => {
    type L = {
      drawing: { id: string };
      x: number;
      y: number;
      lift: number;
      alpha: number;
      height: number;
      worn: L[];
    };
    const s = window.__cs.showing.value?.scene as unknown as {
      asked: { id: string };
      placed: L | null;
      gate: { open: number } | null;
      crown: L | null;
      hero: L | null;
      helper: L;
    };
    const head = s.hero ?? s.helper;
    return {
      mine: s.placed?.drawing.id === s.asked.id,
      placed: s.placed && {
        x: s.placed.x,
        y: s.placed.y,
        lift: s.placed.lift,
        alpha: s.placed.alpha,
        height: s.placed.height,
      },
      gate: s.gate?.open ?? 0,
      worn: head.worn.map((w) => ({ mine: w.drawing.id === s.asked.id, lift: w.lift, alpha: w.alpha })),
    };
  });

test('the flag stands on the summit', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await start(page, 'c3p4');
  expect((await look(page)).placed).toBeNull();
  await playPage(page);
  await fastForward(page, 3000);
  const it = await look(page);
  expect(it.mine).toBe(true);
  expect(it.placed).toMatchObject({ lift: 0, alpha: 1 });
  // on the mountain, and clear of the row of stars along the top
  expect(it.placed?.y).toBeLessThan(170);
  expect((it.placed?.y ?? 0) - (it.placed?.height ?? 0)).toBeGreaterThan(55);
  expect(errors).toEqual([]);
});

test('the key opens the castle gate', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await start(page, 'c5p1');
  expect((await look(page)).gate).toBe(0);
  await playPage(page);
  await fastForward(page, 6000);
  const it = await look(page);
  expect(it.mine).toBe(true);
  expect(it.gate).toBe(1);
  // the page ends on its own line, said when the key turns
  await expect(page.getByTestId('caption')).toHaveText(/^(Klik|Click)!/);
  expect(errors).toEqual([]);
});

test('the crown lands on the head of the one who won it', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await start(page, 'c5boss');
  expect((await look(page)).worn).toEqual([]);
  await playPage(page);
  await fastForward(page, 6000);
  expect((await look(page)).worn).toEqual([{ mine: true, lift: 0, alpha: 1 }]);
  expect(errors).toEqual([]);
});
