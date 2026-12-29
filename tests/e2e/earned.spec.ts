/** The flag, the key, the crown and the fish do what they were drawn for once their page is painted. */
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

test('the fish is the captain of the first boat out of the lock', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await start(page, 'c2p3');
  const fleet = () =>
    page.evaluate(() => {
      type L = { drawing: { id: string }; x: number; y: number; size: number; height: number; alpha: number };
      const s = window.__cs.showing.value?.scene as unknown as {
        asked: { id: string };
        boat: { id: string };
        voyage: { lock: { open: number }; fleet: { boat: L; captain: L | null; k: number }[] } | null;
      };
      return (
        s.voyage && {
          open: s.voyage.lock.open,
          arrived: s.voyage.fleet.every((f) => f.k === 1 && f.boat.alpha === 1),
          mine: s.voyage.fleet.every((f) => f.boat.drawing.id === s.boat.id),
          captains: s.voyage.fleet.map((f) => f.captain?.drawing.id === s.asked.id),
          boat: { x: s.voyage.fleet[0]?.boat.x ?? 0, size: s.voyage.fleet[0]?.boat.size ?? 0 },
          captain: s.voyage.fleet[0]?.captain && {
            x: s.voyage.fleet[0].captain.x,
            top: s.voyage.fleet[0].captain.y - s.voyage.fleet[0].captain.height,
            size: s.voyage.fleet[0].captain.size,
          },
        }
      );
    });
  expect(await fleet()).toBeNull();
  await playPage(page);
  await fastForward(page, 3000);
  const it = await fleet();
  expect(it).toMatchObject({ open: 1, arrived: true, mine: true, captains: [true, false, false, false] });
  // in the boat, and large enough to be seen
  expect(Math.abs((it?.captain?.x ?? 0) - (it?.boat.x ?? 0))).toBeLessThan((it?.boat.size ?? 0) / 2);
  expect(it?.captain?.size ?? 0).toBeGreaterThan(120);
  expect(errors).toEqual([]);
});

for (const [where, id] of [
  ['on the summit', 'c3p4'],
  ['in the field of the scarecrow', 'c4p3'],
  ['in the castle', 'c5p2'],
] as const)
  test(`${where} the helpers dance, not what was drawn for the page`, async ({ page }) => {
    const errors = watchErrors(page);
    await open(page);
    await start(page, id);
    await playPage(page);
    await fastForward(page, 2000);
    const dancers = await page.evaluate(() => {
      const s = window.__cs.showing.value?.scene as unknown as {
        helper: { drawing: { id: string } };
        stamp: { stamps: { drawing: { id: string } }[] };
      };
      return { helper: s.helper.drawing.id, ids: s.stamp.stamps.map((x) => x.drawing.id) };
    });
    expect(dancers.ids).toHaveLength(12);
    expect(new Set(dancers.ids)).toEqual(new Set([dancers.helper]));
    expect(errors).toEqual([]);
  });

test('after the ending the whole map has its colour, up to its corners', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const colour = (ended: boolean) =>
    page.evaluate((e) => {
      const g = window.__cs.game as unknown as { story: { value: Record<string, unknown> } };
      const done = [1, 2, 3, 4, 5].flatMap((c) => ['p1', 'p2', 'p3', 'p4', 'boss'].map((p) => `c${c}${p}`));
      g.story.value = { ...g.story.value, ended: e, next: e ? null : 'c5boss', done };
      window.__cs.go({ name: 'cover' });
      window.__cs.go({ name: 'map' });
      const s = window.__cs.showing.value?.scene as unknown as { layers: { all: number } } | undefined;
      return s?.layers.all;
    }, ended);
  expect(await colour(false)).toBe(0);
  expect(await colour(true)).toBe(1);
  expect(errors).toEqual([]);
});

test('what the player drew hangs on the cable, and takes the hero and the helper to the top', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await open(page);
  const at = () =>
    page.evaluate(() => {
      type L = { drawing: { id: string }; x: number; y: number; alpha: number };
      const s = window.__cs.showing.value?.scene as unknown as {
        asked: { id: string };
        boat: { id: string };
        ride: {
          aboard: boolean;
          own: { body: L; u: number };
          cheese: { alpha: number }[];
          riders: L[];
        } | null;
      };
      return {
        stamp: s.asked.id.replace('builtin-', ''),
        vessel: s.boat.id.replace('builtin-', ''),
        ride: s.ride && {
          aboard: s.ride.aboard,
          up: s.ride.own.u,
          hangs: s.ride.own.body.drawing.id === s.boat.id,
          cheese: s.ride.cheese.map((c) => c.alpha),
          off: s.ride.riders.map((r) => Math.abs(r.x - (s.ride?.own.body.x ?? 0))),
        },
      };
    });
  // elsewhere the boat is still the boat
  await start(page, 'c2p1');
  expect((await at()).vessel).toBe('c2.boat');
  await start(page, 'c3p2');
  expect(await at()).toEqual({ stamp: 'c3.snack', vessel: 'c3.cabin', ride: null });
  await playPage(page);
  await fastForward(page, 6000);
  const { ride } = await at();
  expect(ride).toMatchObject({ aboard: true, hangs: true, cheese: [0, 0] });
  expect(ride?.up).toBeGreaterThan(0.8);
  // everybody is in the cabin, not left behind at the foot of the page
  expect(ride?.off.length).toBeGreaterThan(0);
  for (const d of ride?.off ?? []) expect(d).toBeLessThan(150);
  expect(errors).toEqual([]);
});

test('the page of the cable car asks for its drawing first', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const { story } = window.__cs.game;
    const done = ['p0'];
    for (const c of [1, 2]) for (const p of ['p1', 'p2', 'p3', 'p4', 'boss']) done.push(`c${c}${p}`);
    story.value = { ...story.value, next: 'c3p2', done: [...done, 'c3p1'] };
    window.__cs.go({ name: 'map' });
  });
  await page.getByTestId('map-next').click();
  await expect
    .poll(() => page.evaluate(() => window.__cs.showing.value?.screen))
    .toMatchObject({ name: 'studio', id: 'c3.cabin' });
});
