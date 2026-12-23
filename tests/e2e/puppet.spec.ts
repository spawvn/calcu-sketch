import { expect, type Page, test } from '@playwright/test';
import {
  drawPuppet,
  fastForward,
  marksOf,
  mouseStroke,
  open,
  openStudio,
  PUPPET_LIMBS,
  screenName,
  settle,
  typeAnswer,
  untilReady,
  watchErrors,
} from './helpers';

/** Which part every mark of the drawing in the studio belongs to; an eye and a wipe say what they are. */
const parts = async (page: Page): Promise<string[]> =>
  (await marksOf(page)).map((m) =>
    m.k === 's' ? `${m.tool === 'eraser' ? 'eraser:' : ''}${(m.limb as string) ?? 'body'}` : (m.k as string),
  );

interface Posed {
  puppet: boolean;
  pose: { armL?: number; armR?: number; legL?: number; legR?: number };
}

/**
 * Lets game time run on until a leg and an arm have swung as far as `want` says, and tells how far they got; it
 * gives up after twenty seconds of the machine's own time.
 *
 * The whole watch is one call into the page: asked from outside after every step it costs a picture and two round
 * trips each time, and WebKit on the CI machine, which paints without a graphics card, then needs longer than the
 * test is given. Between stretches of game time the page gets a moment for its own work: an answer is written to
 * storage before anybody cheers, and on a slow machine that takes a while.
 */
function watch(
  page: Page,
  who: 'sprite' | 'hero',
  want: { leg?: number; arm?: number },
): Promise<{ leg: number; arm: number }> {
  return page.evaluate(
    async ({ who, want }) => {
      let leg = 0;
      let arm = 0;
      const look = (): void => {
        const scene = window.__cs.showing.value?.scene as unknown as Record<string, Posed | null>;
        const pose = scene[who]?.pose;
        if (!pose) return;
        leg = Math.max(leg, Math.abs(pose.legL ?? 0), Math.abs(pose.legR ?? 0));
        arm = Math.max(arm, Math.abs(pose.armL ?? 0), Math.abs(pose.armR ?? 0));
      };
      const far = (): boolean => leg > (want.leg ?? -1) && arm > (want.arm ?? -1);
      const t0 = performance.now();
      while (!far() && performance.now() - t0 < 20_000) {
        await window.__cs.stage.fastForward(200, 33, look);
        await new Promise((r) => setTimeout(r, 20));
      }
      return { leg, arm };
    },
    { who, want },
  );
}

const busy = (page: Page): Promise<boolean> =>
  page.evaluate(() => {
    const scene = window.__cs.showing.value?.scene as unknown as { busy: { value: boolean } };
    return scene.busy.value;
  });

test.describe('the puppet workshop', () => {
  test('arms and legs are drawn as parts of their own; the puppet walks and waves when the workshop closes', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    await openStudio(page, 'hero', 'hero');
    // the workshop is one of the tools, open from the start; until it is opened the page is the plain studio
    await expect(page.getByTestId('tool-puppet')).toBeVisible();
    await expect(page.getByTestId('move-hop')).toBeVisible();
    await expect(page.getByTestId('puppet-parts')).toHaveCount(0);

    await page.getByTestId('tool-puppet').click();
    await expect(page.getByTestId('puppet-parts')).toBeVisible();
    await expect(page.getByTestId('move-hop')).toHaveCount(0);
    await expect(page.getByTestId('studio-prompt')).toContainText('hoofd');
    await page.getByTestId('part-armL').click();
    await expect(page.getByTestId('studio-prompt')).toContainText('schouder');
    await page.getByTestId('part-legR').click();
    await expect(page.getByTestId('studio-prompt')).toContainText('heup');

    await drawPuppet(page);
    expect(await parts(page)).toEqual(['body', 'body', 'e', 'e', 'body', 'armL', 'armR', 'legL', 'legR']);
    // the eraser rubs out whatever is under it: its line belongs to no part
    await page.getByTestId('tool-eraser').click();
    await mouseStroke(page, [
      [880, 120],
      [930, 170],
    ]);
    expect((await parts(page)).at(-1)).toBe('eraser:body');
    // picking a part puts the pen back in hand
    await page.getByTestId('part-legR').click();
    await expect(page.getByTestId('tool-pen')).toHaveAttribute('aria-pressed', 'true');
    // undo and redo keep a line with its part
    await page.getByTestId('undo').click();
    await page.getByTestId('undo').click();
    expect((await parts(page)).at(-1)).toBe('legL');
    await page.getByTestId('redo').click();
    expect((await parts(page)).at(-1)).toBe('legR');

    // closing the workshop: the puppet walks a little way on its own legs, waves, and walks back
    await page.getByTestId('tool-puppet').click();
    expect(await busy(page)).toBe(true);
    const seen = await watch(page, 'sprite', { leg: 0.3, arm: 1.5 });
    expect(seen.leg).toBeGreaterThan(0.3);
    expect(seen.arm).toBeGreaterThan(1.5);
    await fastForward(page, 6000);
    await expect.poll(() => busy(page)).toBe(false);
    await expect(page.getByTestId('puppet-parts')).toHaveCount(0);
    await expect(page.getByTestId('move-hop')).toBeVisible();
    // the picture itself is what was drawn: nothing was added or moved by the walk
    expect(await parts(page)).toEqual(['body', 'body', 'e', 'e', 'body', 'armL', 'armR', 'legL', 'legR']);
    const leg = (await marksOf(page)).at(-1) as { p: number[] };
    expect(leg.p.length / 3).toBeGreaterThan(PUPPET_LIMBS.legR.length);

    // it is kept: after a reload the drawing is a puppet still, and its workshop opens with it
    await page.getByTestId('done').click();
    await expect.poll(() => screenName(page)).toBe('cover');
    await page.reload();
    await settle(page);
    await openStudio(page, 'hero', 'hero');
    await expect(page.getByTestId('puppet-parts')).toBeVisible();
    expect(await parts(page)).toEqual(['body', 'body', 'e', 'e', 'body', 'armL', 'armR', 'legL', 'legR']);
    expect(errors).toEqual([]);
  });

  test('a puppet hero plays along: arms up at a right answer; only creatures get the workshop', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    await openStudio(page, 'hero', 'hero');
    await drawPuppet(page);
    await page.getByTestId('done').click();
    await expect.poll(() => screenName(page)).toBe('cover');

    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    await page.evaluate(() => window.__cs.go({ name: 'play', page: 'c1p1' }));
    await expect.poll(() => screenName(page)).toBe('play');
    const st = await untilReady(page);
    expect(
      await page.evaluate(() => {
        const scene = window.__cs.showing.value?.scene as unknown as { hero: { puppet: boolean } | null };
        return scene.hero?.puppet;
      }),
    ).toBe(true);
    await typeAnswer(page, st.expected as number);
    const seen = await watch(page, 'hero', { arm: 1.5 });
    expect(seen.arm).toBeGreaterThan(1.5);
    await untilReady(page);

    // a thing that is not a creature is drawn in the plain studio
    await openStudio(page, 'c2.boat', 'prop');
    await expect(page.getByTestId('tool-pen')).toBeVisible();
    await expect(page.getByTestId('tool-puppet')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
