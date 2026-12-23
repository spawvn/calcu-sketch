import { expect, type Page, test } from '@playwright/test';
import { open, playPage, screenName, speedUp, typeAnswer, untilReady, watchErrors } from './helpers';

interface Villain {
  tamed: boolean;
  belly: string;
  mood: string;
  alpha: number;
  color: string;
  y: number;
  ry: number;
}

/** The villain as the scene on screen holds him: in a story scene, on the map, or as the boss of his page. */
const villain = (page: Page) =>
  page.evaluate(() => {
    const s = window.__cs.showing.value?.scene as unknown as { villain?: Villain; boss?: Villain };
    const v = s.villain ?? s.boss;
    return v
      ? {
          tamed: v.tamed,
          belly: v.belly,
          mood: v.mood,
          alpha: v.alpha,
          color: v.color,
          top: v.y - v.ry * 1.62,
        }
      : null;
  });

/** The monster on the cutting board, and what the lumps cut off it are made of. */
const onTheBoard = (page: Page) =>
  page.evaluate(() => {
    const s = window.__cs.showing.value?.scene as unknown as {
      cut: { monster: Partial<Villain>; ink: string };
    };
    return { tamed: s.cut.monster.tamed, ink: s.cut.ink };
  });

/** The story as it stands after the Evil Eraser: every page done, nothing next. */
const endTheStory = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const g = window.__cs.game;
    const done = ['p0'];
    for (let c = 1; c <= 5; c++) for (const p of ['p1', 'p2', 'p3', 'p4', 'boss']) done.push(`c${c}${p}`);
    g.story.value = { ...g.story.value, ended: true, next: null, done };
  });

const go = async (page: Page, screen: unknown, name: string): Promise<void> => {
  await page.evaluate((s) => window.__cs.go(s), screen);
  await expect.poll(() => screenName(page)).toBe(name);
};

test.describe('the Evil Eraser', () => {
  test('evil with 936 on his sleeve, cut as rubber, and tame once he is cut down to size', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const errors = watchErrors(page);
    await open(page);

    // asleep on his castle, horns and all inside the page
    await go(page, { name: 'scene', id: 'eraser' }, 'scene');
    await expect(page.getByTestId('caption')).toContainText('Gemene Gum');
    let v = await villain(page);
    expect(v).toMatchObject({ tamed: false, belly: '936', mood: 'asleep', alpha: 1 });
    expect(v?.top).toBeGreaterThan(0);

    await go(page, { name: 'map' }, 'map');
    v = await villain(page);
    expect(v).toMatchObject({ tamed: false, belly: '936', mood: 'asleep' });
    expect(v?.top).toBeGreaterThan(0);

    // his own page: awake and scowling while the stairs are climbed
    await go(page, { name: 'play', page: 'c5boss' }, 'play');
    await speedUp(page);
    let st = await untilReady(page);
    v = await villain(page);
    expect(v).toMatchObject({ tamed: false, belly: '936', mood: 'grumpy', alpha: 1 });
    // under the row of stars
    expect(v?.top).toBeGreaterThan(50);
    const rubber = v?.color;
    expect((await onTheBoard(page)).tamed).toBeUndefined();

    // the last sum is him: he comes down to be cut, and what is cut off him is rubber
    for (let n = 0; n < 60 && !st.sum.includes('936'); n++) {
      await typeAnswer(page, st.expected as number);
      st = await untilReady(page);
    }
    expect(st.sum).toContain('936');
    expect(await onTheBoard(page)).toEqual({ tamed: false, ink: rubber });
    expect((await villain(page))?.alpha).toBe(0);

    await playPage(page);
    await expect(page.getByTestId('caption')).toContainText('936 : 4 = 234');
    await expect.poll(() => villain(page)).toMatchObject({ tamed: true, belly: '', alpha: 1 });

    // the ending and the map after it: small and tame
    await endTheStory(page);
    await go(page, { name: 'scene', id: 'ending' }, 'scene');
    expect(await villain(page)).toMatchObject({ tamed: true, belly: '', mood: 'giggle' });
    await go(page, { name: 'map' }, 'map');
    expect(await villain(page)).toMatchObject({ tamed: true, belly: '', mood: 'giggle' });
    expect(errors).toEqual([]);
  });
});
