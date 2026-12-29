/** The fish from the page of the lock lives in the canal on the map, and leaps when it is tapped. */
import { expect, type Page, test } from '@playwright/test';
import { open, settle, watchErrors } from './helpers';

const pond = (page: Page) =>
  page.evaluate(() => {
    const s = window.__cs.showing.value?.scene as unknown as {
      pond: {
        here: boolean;
        leaps: number;
        fish: { drawing: { id: string }; x: number; lift: number };
      } | null;
    };
    return s.pond && { here: s.pond.here, leaps: s.pond.leaps, x: s.pond.fish.x, lift: s.pond.fish.lift };
  });

/** The map of a player who has painted these pages and goes on at `next`. */
async function map(page: Page, next: string, done: string[]): Promise<void> {
  await page.evaluate(
    async ([n, d]) => {
      const store = window.__cs.store as unknown as { set(k: string, v: unknown): Promise<void> };
      const game = window.__cs.game as unknown as { story: { value: Record<string, unknown> } };
      await store.set('story', { ...game.story.value, next: n, done: d });
    },
    [next, done] as const,
  );
  await page.reload();
  await settle(page);
  await page.evaluate(() => window.__cs.go({ name: 'map' }));
}

/** A tap at a place on the page, measured from the button on the current place. */
async function tapAt(
  page: Page,
  at: { x: number; y: number },
  node: { x: number; y: number },
): Promise<void> {
  const b = await page.getByTestId('map-next').boundingBox();
  if (!b) throw new Error('no button on the map');
  const unit = b.width / 96;
  await page.mouse.click(
    b.x + b.width / 2 + (at.x - node.x) * unit,
    b.y + b.height / 2 + (at.y - node.y) * unit,
  );
}

test('the fish lives in the canal and leaps when it is tapped', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);

  // no fish before its page is painted
  await map(page, 'c2p3', ['c2p1', 'c2p2']);
  await expect(page.getByTestId('map-next')).toHaveAttribute('data-page', 'c2p3');
  expect(await pond(page)).toBeNull();

  await map(page, 'c2p4', ['c2p1', 'c2p2', 'c2p3']);
  await expect(page.getByTestId('map-next')).toHaveAttribute('data-page', 'c2p4');
  const before = await pond(page);
  expect(before).toMatchObject({ here: true, leaps: 0 });
  const node = { x: 325, y: 744 };
  // the water beside it does nothing
  await tapAt(page, { x: 430, y: 790 }, node);
  expect((await pond(page))?.leaps).toBe(0);
  for (const n of [1, 2]) {
    await tapAt(page, { x: before?.x ?? 0, y: 690 }, node);
    await expect.poll(async () => (await pond(page))?.leaps).toBe(n);
    // up, and down again
    await expect.poll(async () => (await pond(page))?.lift ?? 0).toBeGreaterThan(0);
    await expect.poll(async () => (await pond(page))?.lift).toBe(0);
  }
  expect(errors).toEqual([]);
});
