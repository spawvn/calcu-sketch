import { expect, test } from '@playwright/test';
import {
  at,
  fastForward,
  firstClosedChapter,
  lineOf,
  mouseStroke,
  open,
  playPage,
  playState,
  releasedPages,
  screenName,
  settle,
  speedUp,
  typeAnswer,
  untilReady,
  watchErrors,
} from './helpers';

const story = (page: import('@playwright/test').Page) => page.evaluate(() => window.__cs.game.story.value);

test.describe('the story', () => {
  test('a new game goes from the language choice through the first ten minutes to the map', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page, './', { intro: true });
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    expect(await screenName(page)).toBe('lang');
    await page.getByTestId('first-en').click();

    // Dot arrives and asks for a helper
    await expect.poll(() => screenName(page)).toBe('scene');
    await fastForward(page, 3000);
    await expect(page.getByTestId('caption')).toContainText('Dot');
    for (let i = 0; i < 4; i++) await page.getByTestId('scene-next').click();
    await expect.poll(() => screenName(page)).toBe('studio');
    await expect(page.getByTestId('studio-prompt')).toContainText('helper');
    await mouseStroke(page, lineOf(300, 300, 600, 600));
    await page.getByTestId('done').click();

    // straight away, the first stamp: 2 × 3, the first row by hand, with the helper just drawn
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    await untilReady(page);
    await expect(page.getByTestId('sum')).toHaveAttribute('data-sum', '2 × 3');
    await expect(page.getByTestId('numpad')).not.toHaveClass(/pulse/);
    for (let i = 0; i < 3; i++) {
      const [x, y] = await at(page, 500, 520);
      await page.mouse.click(x, y);
    }
    await expect(page.getByTestId('numpad')).toHaveClass(/pulse/);
    await expect(page.getByTestId('caption')).toContainText('How many');
    // the keys are breathing, so the click does not wait for them to hold still
    await page.getByTestId('numpad').locator('[data-key="6"]').click({ force: true });
    await expect(page.getByTestId('answer')).toHaveText('6');
    await page.getByTestId('numpad').locator('[data-key="ok"]').click();
    const st = await untilReady(page);
    expect(st.done).toBe(true);
    expect(st.dabs).toEqual({ planned: 1, filled: 1 });
    await page.getByTestId('play-next').click();

    // the hero, the name, and the cover as the payoff
    await expect(page.getByTestId('studio-prompt')).toContainText('hero');
    await mouseStroke(page, lineOf(400, 200, 500, 700));
    await page.getByTestId('done').click();
    await expect(page.getByTestId('studio-prompt')).toContainText('name');
    await page.getByTestId('done').click();
    await expect.poll(() => screenName(page)).toBe('cover');
    await expect(page.getByTestId('cover-line')).toContainText('sketchbook');

    // the adventure door: the Evil Eraser, then the map with the first page of the Polder waiting
    await page.getByTestId('door-adventure').click();
    await expect.poll(() => screenName(page)).toBe('scene');
    await fastForward(page, 1000);
    await expect(page.getByTestId('caption')).toContainText('Evil Eraser');
    for (let i = 0; i < 4; i++) await page.getByTestId('scene-next').click();
    await expect.poll(() => screenName(page)).toBe('map');
    expect((await story(page)).next).toBe('c1p1');
    await expect(page.getByTestId('map-next')).toHaveAttribute('data-page', 'c1p1');
    await expect(page.getByTestId('map-next')).toHaveAttribute('data-open', 'true');

    // it is all kept: after a reload the game opens on the cover, in English, with the story where it was
    await page.reload();
    await settle(page, { intro: true });
    expect(await screenName(page)).toBe('cover');
    await expect(page.getByTestId('cover-line')).toContainText('Dot');
    expect((await story(page)).next).toBe('c1p1');
    expect(errors).toEqual([]);
  });

  test('a page of the Polder: a wrong number is acted out and asked again, the page survives a reload, and painting it moves the story on', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    await open(page);
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    await speedUp(page);
    await page.getByTestId('door-adventure').click();
    await page.getByTestId('map-next').click();
    await expect.poll(() => screenName(page)).toBe('play');
    const first = await untilReady(page);
    expect(first.dabs.filled).toBe(0);
    expect(first.dabs.planned).toBeGreaterThanOrEqual(6);
    expect(first.dabs.planned).toBeLessThanOrEqual(18);

    // three too many: the same sum comes back with an empty box, and nothing is painted
    await typeAnswer(page, (first.expected as number) + 3);
    // (what Stip says depends on the sum: three too many can also be the fact next door)
    await expect(page.getByTestId('caption')).toContainText(
      /geen plek|som ernaast|Tel de laatste|plus|cijfers/,
    );
    const again = await untilReady(page);
    expect(again.sum).toBe(first.sum);
    expect(again.typed).toBe('');
    expect(again.dabs.filled).toBe(0);

    // the right number paints: half a dab, because it was not a first try
    await typeAnswer(page, first.expected as number);
    const second = await untilReady(page);
    expect(second.dabs.filled).toBe(0.5);
    await typeAnswer(page, second.expected as number);
    const third = await untilReady(page);
    expect(third.dabs.filled).toBe(1.5);

    // closing the game in the middle of a page loses nothing
    await page.reload();
    await settle(page);
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    await speedUp(page);
    await page.getByTestId('door-adventure').click();
    await page.getByTestId('map-next').click();
    const back = await untilReady(page);
    expect(back.dabs.filled).toBe(1.5);
    expect(back.sum).toBe(third.sum);

    const answers = await playPage(page);
    expect(answers).toBeGreaterThan(4);
    expect((await playState(page)).done).toBe(true);
    await page.getByTestId('play-next').click();
    await expect.poll(() => screenName(page)).toBe('map');
    const s = await story(page);
    expect(s.done).toContain('c1p1');
    expect(s.next).toBe('c1p2');
    await expect(page.getByTestId('map-next')).toHaveAttribute('data-page', 'c1p2');
    expect(errors).toEqual([]);
  });

  test('the release list: a place that is not released cannot be entered, except behind ?debug', async ({
    page,
  }) => {
    const closed = firstClosedChapter();
    test.skip(closed > 5, 'the whole story is released');
    const toClosedPlace = () =>
      page.evaluate(
        (to) => {
          const g = window.__cs.game;
          g.story.value = { ...g.story.value, next: to.next, done: to.done };
          window.__cs.go({ name: 'map' });
        },
        { next: `c${closed}p1`, done: ['p0', ...releasedPages()] },
      );
    await open(page);
    await toClosedPlace();
    await expect(page.getByTestId('map-next')).toHaveAttribute('data-page', `c${closed}p1`);
    await expect(page.getByTestId('map-next')).toHaveAttribute('data-open', 'false');
    await expect(page.getByTestId('caption')).toContainText('getekend');
    await page.getByTestId('map-next').click();
    expect(await screenName(page)).toBe('map');

    await open(page, './?debug');
    await toClosedPlace();
    await expect(page.getByTestId('map-next')).toHaveAttribute('data-open', 'true');
  });

  test('the Cheese Mountains: a split sum is typed in three steps, and a ladder rung by rung', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    const card = () =>
      page.evaluate(() => {
        const s = window.__cs.showing.value?.scene as unknown as {
          card: { value: { problem: string; step: string; tokens: string[]; values: number[] } | null };
        };
        const v = s.card.value;
        return {
          sum: v?.problem ?? '',
          step: v?.step ?? '',
          tokens: v?.tokens.join(' ') ?? '',
          values: v?.values ?? [],
        };
      });
    const goTo = async (id: string, kind: string) => {
      await page.evaluate((pageId) => {
        window.__cs.setAnswerMs(2500);
        window.__cs.go({ name: 'play', page: pageId });
      }, id);
      await expect.poll(() => screenName(page)).toBe('play');
      await speedUp(page);
      let st = await untilReady(page);
      for (let n = 0; n < 40 && !(await card()).sum.startsWith(kind); n++) {
        await typeAnswer(page, st.expected as number);
        st = await untilReady(page);
      }
      return st;
    };

    // the cheese cave: 6 × 14 is 6 × 10 and 6 × 4, and then the two together
    let st = await goTo('c3p3', 'sm:');
    const first = await card();
    expect(first.step).toBe('part');
    expect(first.tokens).toContain('×');
    const [rows, each] = first.sum.split(':').slice(1).map(Number) as [number, number];
    // a wrong part: the same step waits again, and nothing is painted
    await typeAnswer(page, (st.expected as number) + 7);
    const again = await untilReady(page);
    expect((await card()).tokens).toBe(first.tokens);
    expect(again.dabs.filled).toBe(st.dabs.filled);
    await typeAnswer(page, again.expected as number);
    st = await untilReady(page);
    expect((await card()).values).toHaveLength(1);
    await typeAnswer(page, st.expected as number);
    st = await untilReady(page);
    const total = await card();
    expect(total.step).toBe('total');
    expect(total.tokens).toContain('+');
    expect(st.expected).toBe(rows * each);
    const before = st.dabs.filled;
    await typeAnswer(page, st.expected as number);
    st = await untilReady(page);
    // only the whole sum paints: one dab for three steps
    expect(st.dabs.filled).toBeGreaterThan(before);
    expect((await card()).sum).not.toBe(first.sum);

    // the summit: Stip's ladder, 10 × to 50 × and then the two big rungs
    await page.evaluate(() => window.__cs.go({ name: 'map' }));
    await expect.poll(() => screenName(page)).toBe('map');
    st = await goTo('c3p4', 'ld:');
    const ladder = (await card()).sum;
    const divisor = Number(ladder.split(':')[1]);
    const rungs = [10, 20, 30, 40, 50, 100, 200];
    const dabs = st.dabs.filled;
    for (const [i, times] of rungs.entries()) {
      const now = await card();
      expect(now.sum).toBe(ladder);
      expect(now.values).toHaveLength(i);
      expect(st.expected).toBe(times * divisor);
      await typeAnswer(page, st.expected as number);
      st = await untilReady(page);
    }
    expect(st.dabs.filled).toBeGreaterThan(dabs);
    await playPage(page);
    await expect(page.getByTestId('play-next')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('the Tulip Fields: a cake is cut, its chunks are shared out and added up; any fair cut is accepted', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.evaluate(() => {
      window.__cs.setAnswerMs(2500);
      window.__cs.go({ name: 'play', page: 'c4p1' });
    });
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    const card = () =>
      page.evaluate(() => {
        const s = window.__cs.showing.value?.scene as unknown as {
          card: {
            value: {
              problem: string;
              step: string;
              tokens: string[];
              division: {
                divisor: number;
                notches: number[];
                monster: { left: number; chunks: { size: number; share: number | null }[] };
                layout: { type: string }[];
              } | null;
            } | null;
          };
        };
        const v = s.card.value;
        return {
          sum: v?.problem ?? '',
          step: v?.step ?? '',
          tokens: v?.tokens.join(' ') ?? '',
          divisor: v?.division?.divisor ?? 0,
          notches: v?.division?.notches ?? [],
          left: v?.division?.monster.left ?? 0,
          chunks: v?.division?.monster.chunks ?? [],
          lines: v?.division?.layout.map((l) => l.type) ?? [],
        };
      });
    let st = await untilReady(page);
    for (let n = 0; n < 40 && (await card()).step !== 'cut'; n++) {
      await typeAnswer(page, st.expected as number);
      st = await untilReady(page);
    }
    const first = await card();
    expect(first.sum).toMatch(/^sp:/);
    // guided: the cake has notches at the easy cuts, and the paper shows the sum, the roof and two blanks
    expect(first.notches.length).toBeGreaterThan(0);
    expect(first.lines).toEqual(['head', 'roof', 'parts']);
    // the sum card asks for the chunk, with the sum itself above it
    await expect(page.getByTestId('sum-parent')).toContainText(':');
    // a chunk the divisor cannot share fairly is undone and asked again: it is never trimmed to fit
    await typeAnswer(page, first.divisor + 1);
    const again = await untilReady(page);
    expect((await card()).step).toBe('cut');
    expect((await card()).chunks).toHaveLength(0);
    expect(again.dabs.filled).toBe(st.dabs.filled);
    // any fair chunk is a good cut: here the smallest one there is
    await typeAnswer(page, first.divisor);
    st = await untilReady(page);
    const cut = await card();
    expect(cut.sum).toBe(first.sum);
    expect(cut.chunks[0]?.size).toBe(first.divisor);
    // the scratch paper opens over the page, takes a scribble, and closes again
    await page.getByTestId('scratch').click();
    const paper = page.getByTestId('scratch-paper');
    await expect(paper).toBeVisible();
    const box = (await paper.boundingBox()) as { x: number; y: number; width: number; height: number };
    // how much ink is on the paper: the share of its pixels that are not see-through
    const ink = () =>
      paper.locator('canvas').evaluate((c: HTMLCanvasElement) => {
        const data = c.getContext('2d')?.getImageData(0, 0, c.width, c.height).data ?? [];
        let n = 0;
        for (let i = 3; i < data.length; i += 4) if ((data[i] as number) > 0) n++;
        return n;
      });
    expect(await ink()).toBe(0);
    await page.mouse.move(box.x + 100, box.y + 200);
    await page.mouse.down();
    await page.mouse.move(box.x + 260, box.y + 260, { steps: 5 });
    await page.mouse.up();
    const drawn = await ink();
    expect(drawn).toBeGreaterThan(200);
    // a finger writes on it too
    await paper.locator('canvas').evaluate((c: HTMLCanvasElement) => {
      const r = c.getBoundingClientRect();
      const fire = (type: string, x: number, y: number) =>
        c.dispatchEvent(
          new PointerEvent(type, {
            pointerId: 7,
            pointerType: 'touch',
            isPrimary: true,
            bubbles: true,
            clientX: r.left + x,
            clientY: r.top + y,
            buttons: type === 'pointerup' ? 0 : 1,
          }),
        );
      fire('pointerdown', 120, 320);
      for (let i = 1; i <= 6; i++) fire('pointermove', 120 + i * 30, 320 + i * 8);
      fire('pointerup', 300, 368);
    });
    const more = await ink();
    expect(more).toBeGreaterThan(drawn + 100);
    // closing the paper keeps what was written while the sum is on the page; wiping takes it away
    await page.getByTestId('scratch-close').click();
    await expect(paper).toHaveCount(0);
    await page.getByTestId('scratch').click();
    await expect(paper).toBeVisible();
    // the sheet puts its lines back just after it opens: a slow machine can look before it has
    await expect.poll(ink).toBe(more);
    await page.getByTestId('scratch-wipe').click();
    await expect.poll(ink).toBe(0);
    await page.getByTestId('scratch-close').click();
    await expect(paper).toHaveCount(0);

    // from here on the tidy way: every step right, until the sum is done
    const before = st.dabs.filled;
    const steps: string[] = [];
    for (let n = 0; n < 30 && (await card()).sum === first.sum; n++) {
      steps.push((await card()).step);
      await typeAnswer(page, st.expected as number);
      st = await untilReady(page);
    }
    expect(steps).toContain('share');
    expect(steps[steps.length - 1]).toBe('total');
    expect(st.dabs.filled).toBeGreaterThan(before);

    await playPage(page);
    await expect(page.getByTestId('play-next')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('the Ink Castle: a bar of three chunks gets two roofs, and the ending is a parade', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.evaluate(() => {
      window.__cs.setAnswerMs(2500);
      window.__cs.go({ name: 'play', page: 'c5p3' });
    });
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    const card = () =>
      page.evaluate(() => {
        const s = window.__cs.showing.value?.scene as unknown as {
          card: {
            value: {
              problem: string;
              step: string;
              division: {
                monster: { chunks: { size: number }[] };
                layout: { type: string }[];
              } | null;
            } | null;
          };
        };
        const v = s.card.value;
        return {
          sum: v?.problem ?? '',
          step: v?.step ?? '',
          chunks: v?.division?.monster.chunks.map((c) => c.size) ?? [],
          lines: v?.division?.layout.map((l) => l.type) ?? [],
        };
      });
    // 536 : 4 is the first bar that needs two cuts: 400, then 120, and 16 is left
    let st = await untilReady(page);
    for (let n = 0; n < 60 && (await card()).sum !== 'sp:536:4'; n++) {
      await typeAnswer(page, st.expected as number);
      st = await untilReady(page);
    }
    expect((await card()).step).toBe('cut');
    let at = await card();
    for (let n = 0; n < 12 && at.sum === 'sp:536:4' && at.step !== 'total'; n++) {
      await typeAnswer(page, st.expected as number);
      st = await untilReady(page);
      at = await card();
    }
    expect(at.step).toBe('total');
    expect(at.chunks).toEqual([400, 120, 16]);
    // the written layout: the sum, a roof with its two numbers, a second roof under what was left, three shares, the total
    expect(at.lines).toEqual(['head', 'roof', 'parts', 'roof', 'parts', 'share', 'share', 'share', 'total']);
    await typeAnswer(page, 134);
    await untilReady(page);
    await playPage(page);
    await expect(page.getByTestId('play-next')).toBeVisible();

    // the ending: four lines from Stip, everything the player drew walks past, and then the map
    await page.evaluate(() => window.__cs.go({ name: 'scene', id: 'ending' }));
    await expect.poll(() => screenName(page)).toBe('scene');
    const parade = () =>
      page.evaluate(() => {
        const s = window.__cs.showing.value?.scene as unknown as { parade: { x: number }[] };
        return s.parade.map((l) => l.x);
      });
    expect((await parade()).length).toBeGreaterThanOrEqual(2);
    await expect(page.getByTestId('caption')).toContainText('Gemene Gum');
    // Everybody walks to the left, and whoever leaves on the left comes round again on the right. Measured over a
    // stretch of game time in one go: between two looks from outside a slow machine lets seconds pass, and the
    // first in the row may be round the back by then.
    const walked = await page.evaluate(async () => {
      const s = window.__cs.showing.value?.scene as unknown as { parade: { x: number }[] };
      const from = s.parade.map((l) => l.x);
      await window.__cs.stage.fastForward(300);
      return s.parade.map((l, i) => l.x - (from[i] as number));
    });
    expect(walked.filter((d) => d < 0).length).toBeGreaterThanOrEqual(walked.length - 1);
    for (let n = 0; n < 8 && (await screenName(page)) === 'scene'; n++) {
      await page.getByTestId('scene-next').click();
      await page.waitForTimeout(150);
    }
    await expect.poll(() => screenName(page)).toBe('map');
    expect(errors).toEqual([]);
  });

  test('a page of the Canals: pancakes are dealt by hand, a wrong share is acted out, and the page can be painted', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.evaluate(() => {
      window.__cs.setAnswerMs(2500);
      window.__cs.go({ name: 'play', page: 'c2p1' });
    });
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    const share = () =>
      page.evaluate(() => {
        const s = window.__cs.showing.value?.scene as unknown as {
          card: { value: { problem: string; support: string; tools: string[] } | null };
          share: { handLeft: number; empty: boolean };
        };
        const v = s.card.value;
        return {
          sum: v?.problem ?? '',
          support: v?.support ?? '',
          left: s.share.handLeft,
          shown: !s.share.empty,
        };
      });
    // play on until a stack of pancakes stands on the page with boats to deal to
    let st = await untilReady(page);
    for (let n = 0; n < 40 && !((await share()).sum.startsWith('d:') && (await share()).left > 0); n++) {
      await typeAnswer(page, st.expected as number);
      st = await untilReady(page);
    }
    const before = await share();
    expect(before.sum).toMatch(/^d:/);
    expect(before.shown).toBe(true);
    expect(st.sum).toContain(':');
    expect(st.sum).not.toContain('÷');
    // one tap deals one round: one drop to every boat
    await page.evaluate(() => {
      const scene = window.__cs.showing.value?.scene as unknown as { tap(x: number, y: number): void };
      scene.tap(500, 500);
    });
    await expect.poll(async () => (await share()).left).toBe(before.left - 1);
    // a share that is too big: the pancakes run out, Stip says so, and the same sum waits again
    await typeAnswer(page, (st.expected as number) + 3);
    const again = await untilReady(page);
    expect(again.sum).toBe(st.sum);
    expect(again.dabs.filled).toBe(st.dabs.filled);
    await expect(page.getByTestId('caption')).toContainText(/op voordat|som ernaast|cijfers/);
    await playPage(page);
    await expect(page.getByTestId('play-next')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("bring to life: three sums wake a drawing from the player's own pages, and it stays awake", async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    // a page of the story is left half done first: the side page must not cost it its place
    await page.getByTestId('door-adventure').click();
    await page.getByTestId('map-next').click();
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    const half = await untilReady(page);
    await typeAnswer(page, half.expected as number);
    const left = await untilReady(page);
    expect(left.dabs.filled).toBeGreaterThan(0);
    await page.getByTestId('play-leave').click();
    await expect.poll(() => screenName(page)).toBe('map');
    await page.getByTestId('map-cover').click();
    await expect.poll(() => screenName(page)).toBe('cover');
    await page.getByTestId('door-pages').click();
    await page.getByTestId('page-new').click();
    await expect.poll(() => screenName(page)).toBe('studio');
    await page.getByTestId('surprise').click();
    await page.getByTestId('done').click();
    await expect.poll(() => screenName(page)).toBe('pages');
    // a still picture: it can be brought to life
    await expect(page.getByTestId('page-alive-0')).toHaveCount(0);
    await page.getByTestId('page-wake-0').click();
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    const first = await untilReady(page);
    expect(first.dabs).toEqual({ planned: 3, filled: 0 });
    expect(await playPage(page)).toBe(3);
    await expect(page.getByTestId('caption')).toContainText('leeft');
    await page.getByTestId('play-next').click();
    await expect.poll(() => screenName(page)).toBe('pages');
    await expect(page.getByTestId('page-alive-0')).toBeVisible();
    await expect(page.getByTestId('page-wake-0')).toHaveCount(0);
    // the mini page is not a page of the story
    expect((await story(page)).done).not.toContain('mini');
    await page.reload();
    await settle(page);
    await page.getByTestId('door-pages').click();
    await expect(page.getByTestId('page-alive-0')).toBeVisible();
    // the story page waits where it was left, sum and all
    await page.evaluate(() => window.__cs.go({ name: 'map' }));
    await page.getByTestId('map-next').click();
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    const back = await untilReady(page);
    expect(back.dabs.filled).toBe(left.dabs.filled);
    expect(back.sum).toBe(left.sum);
    expect(errors).toEqual([]);
  });

  test('a page counts from its last answer: closing the game before turning the page loses nothing', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    await page.getByTestId('door-adventure').click();
    await page.getByTestId('map-next').click();
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    await playPage(page);
    expect((await playState(page)).done).toBe(true);
    // the green button is never tapped: the game is closed while the page is still celebrating
    await page.reload();
    await settle(page);
    const s = await story(page);
    expect(s.done).toContain('c1p1');
    expect(s.next).toBe('c1p2');
    await page.getByTestId('door-adventure').click();
    await expect(page.getByTestId('map-next')).toHaveAttribute('data-page', 'c1p2');
    // and the answers of that page were all kept, each exactly once
    const log = await page.evaluate(async () => (await window.__cs.store?.readLog()) ?? []);
    expect(log.length).toBeGreaterThan(4);
    expect(new Set(log.map((e) => e.id)).size).toBe(log.length);
    expect(errors).toEqual([]);
  });

  test('the arrow on a finished page turns the page: the page is counted and the map tells the news', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    await page.getByTestId('door-adventure').click();
    await page.getByTestId('map-next').click();
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    await playPage(page);
    await expect(page.getByTestId('play-next')).toBeVisible();
    // not the green button: the little arrow in the corner
    await page.getByTestId('play-leave').click();
    await expect.poll(() => screenName(page)).toBe('map');
    await expect(page.getByTestId('map-next')).toHaveAttribute('data-page', 'c1p2');
    const kept = await page.evaluate(() => ({
      pages: window.__cs.settings.value.today.pages,
      open: window.__cs.game.session.value !== null,
    }));
    expect(kept).toEqual({ pages: 1, open: false });
    // the hero walks on from the page just finished, as after the green button
    const from = await page.evaluate(
      () => (window.__cs.showing.value?.screen as { news?: { from?: string } } | undefined)?.news?.from ?? '',
    );
    expect(from).toBe('c1p1');
    expect(errors).toEqual([]);
  });

  test('the last boss beaten and the game closed before the page is turned: the ending still plays, once', async ({
    page,
  }) => {
    test.slow();
    const errors = watchErrors(page);
    await open(page);
    await page.evaluate(() => {
      window.__cs.setAnswerMs(2500);
      const g = window.__cs.game;
      const done = ['p0'];
      for (let c = 1; c <= 5; c++)
        for (const p of ['p1', 'p2', 'p3', 'p4', 'boss'])
          if (`c${c}${p}` !== 'c5boss') done.push(`c${c}${p}`);
      g.story.value = { ...g.story.value, next: 'c5boss', done };
      window.__cs.go({ name: 'play', page: 'c5boss' });
    });
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    const tricks = await page.evaluate(() => window.__cs.settings.value.tricks);
    await playPage(page);
    expect((await playState(page)).done).toBe(true);
    // closed while the Evil Eraser is still shrinking
    await page.reload();
    await settle(page);
    expect(await story(page)).toMatchObject({ ended: true, next: null });
    expect(await page.evaluate(() => window.__cs.settings.value)).toMatchObject({
      tricks: tricks + 1,
      endingSeen: false,
    });
    await page.getByTestId('door-adventure').click();
    await expect.poll(() => screenName(page)).toBe('scene');
    await expect(page.getByTestId('caption')).toContainText('Gemene Gum');
    for (let n = 0; n < 8 && (await screenName(page)) === 'scene'; n++) {
      await page.getByTestId('scene-next').click();
      await page.waitForTimeout(150);
    }
    await expect.poll(() => screenName(page)).toBe('map');
    expect(await page.evaluate(() => window.__cs.settings.value.endingSeen)).toBe(true);
    // the next time the door leads to the map
    await page.reload();
    await settle(page);
    await page.getByTestId('door-adventure').click();
    await expect.poll(() => screenName(page)).toBe('map');
    expect(errors).toEqual([]);
  });

  test('a drawing woken by its third sum stays awake when the game is closed during the show', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    await page.getByTestId('door-pages').click();
    await page.getByTestId('page-new').click();
    await expect.poll(() => screenName(page)).toBe('studio');
    await page.getByTestId('surprise').click();
    await page.getByTestId('done').click();
    await expect.poll(() => screenName(page)).toBe('pages');
    await page.getByTestId('page-wake-0').click();
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    expect(await playPage(page)).toBe(3);
    await expect(page.getByTestId('caption')).toContainText('leeft');
    await page.reload();
    await settle(page);
    await page.getByTestId('door-pages').click();
    await expect(page.getByTestId('page-alive-0')).toBeVisible();
    await expect(page.getByTestId('page-wake-0')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('data from a newer version: the game does not start over it, and says what to do', async ({
    page,
  }) => {
    await open(page);
    const setSchema = (n: number | null) =>
      page.evaluate(
        (value) =>
          new Promise<void>((done, fail) => {
            const req = indexedDB.open('calcu-sketch');
            req.onerror = () => fail(req.error);
            req.onsuccess = () => {
              const db = req.result;
              const tx = db.transaction('meta', 'readwrite');
              const meta = tx.objectStore('meta');
              const get = meta.get('schema');
              get.onsuccess = () => meta.put(value ?? (get.result as number) - 98, 'schema');
              tx.oncomplete = () => {
                db.close();
                done();
              };
            };
          }),
        n,
      );
    await setSchema(99);
    await page.reload();
    await expect(page.getByTestId('trouble')).toHaveAttribute('data-why', 'too-new');
    await expect(page.getByTestId('trouble-backup')).toBeVisible();
    await expect(page.getByTestId('trouble-without')).toHaveCount(0);
    await expect(page.getByTestId('door-adventure')).toHaveCount(0);
    // nothing was written over it: once the game is "updated", everything is as it was
    await setSchema(null);
    await page.reload();
    await settle(page);
    await expect(page.getByTestId('door-adventure')).toBeVisible();
    await expect(page.getByTestId('trouble')).toHaveCount(0);
  });
});
