import { expect, type Page, test } from '@playwright/test';
import { open, playPage, screenName, speedUp, typeAnswer, untilReady, watchErrors } from './helpers';

/** The story as it stands after the Evil Eraser: every page done, nothing next. */
const endTheStory = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const g = window.__cs.game;
    const done = ['p0'];
    for (let c = 1; c <= 5; c++) for (const p of ['p1', 'p2', 'p3', 'p4', 'boss']) done.push(`c${c}${p}`);
    g.story.value = { ...g.story.value, ended: true, next: null, done };
  });

test.describe('the back pages', () => {
  test('the Creature Club is open from day one; the rest waits for the end of the story', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.getByTestId('door-back').click();
    await expect.poll(() => screenName(page)).toBe('back');
    await expect(page.getByTestId('back-daily')).toBeDisabled();
    await expect(page.getByTestId('back-leftovers')).toBeDisabled();
    await expect(page.getByTestId('back-daily-sub')).toContainText('Na het verhaal');
    // the club: the hero and the first helper are in it, and a poke makes one do the trick every creature knows
    await page.getByTestId('back-club').click();
    await expect.poll(() => screenName(page)).toBe('club');
    const members = await page.evaluate(() => {
      const s = window.__cs.showing.value?.scene as unknown as { members: unknown[] } | undefined;
      return s?.members.length ?? 0;
    });
    expect(members).toBe(2);
    await page.evaluate(() => {
      const s = window.__cs.showing.value?.scene as unknown as { pokeAt(i: number): void } | undefined;
      s?.pokeAt(0);
    });
    await expect(page.getByTestId('club-line')).toContainText('Hup');
    await page.getByTestId('back').click();
    await expect.poll(() => screenName(page)).toBe('back');
    await page.getByTestId('back').click();
    await expect.poll(() => screenName(page)).toBe('cover');
    expect(errors).toEqual([]);
  });

  test("in the Creature Club a cow's spot is not on its own: a cow wears it, and does the tricks", async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    // the spot is drawn and its page is done
    await page.evaluate(() =>
      window.__cs.go({
        name: 'studio',
        id: 'c1.spot',
        kind: 'prop',
        prompt: 'studio.c1p2',
        back: { name: 'cover' },
      }),
    );
    await expect(page.getByTestId('studio')).toBeVisible();
    await page.getByTestId('surprise').click();
    await page.getByTestId('done').click();
    await expect.poll(() => screenName(page)).toBe('cover');
    await page.evaluate(() => {
      const g = window.__cs.game;
      g.story.value = { ...g.story.value, done: ['p0', 'c1p1', 'c1p2'] };
    });
    await page.getByTestId('door-back').click();
    await page.getByTestId('back-club').click();
    await expect.poll(() => screenName(page)).toBe('club');
    interface Member {
      l: { drawing: { id: string }; worn: { drawing: { id: string }; turn: number | null }[]; lift: number };
    }
    const cast = await page.evaluate(() => {
      const s = window.__cs.showing.value?.scene as unknown as { members: Member[] };
      return s.members.map((m) => ({
        id: m.l.drawing.id,
        worn: m.l.worn.map((w) => w.drawing.id),
        flat: m.l.worn.every((w) => w.turn !== null),
      }));
    });
    // nobody in the club is a bare spot; one of them is the cow, and what she wears is the player's spot
    expect(cast.map((m) => m.id)).not.toContain('c1.spot');
    const cow = cast.findIndex((m) => m.id === 'builtin-cow');
    expect(cow).toBeGreaterThanOrEqual(0);
    expect(cast[cow]?.worn).toEqual(['c1.spot', 'c1.spot', 'c1.spot']);
    expect(cast[cow]?.flat).toBe(true);
    for (const [i, m] of cast.entries()) if (i !== cow) expect(m.worn, m.id).toEqual([]);
    // a poke: she hops like any other, spots and all. The hop is short, so it is watched from the poke on.
    const lifted = await page.evaluate(
      (cow) =>
        new Promise<number>((done) => {
          const s = window.__cs.showing.value?.scene as unknown as {
            members: Member[];
            pokeAt(i: number): void;
          };
          const began = performance.now();
          let top = 0;
          s.pokeAt(cow);
          const look = () => {
            top = Math.max(top, s.members[cow]?.l.lift ?? 0);
            if (top > 0 || performance.now() - began > 4000) done(top);
            else requestAnimationFrame(look);
          };
          look();
        }),
      cow,
    );
    expect(lifted).toBeGreaterThan(0);
    await expect(page.getByTestId('club-line')).toContainText('Hup');
    await page.waitForTimeout(900);
    expect(errors).toEqual([]);
  });

  test('after the story: a page of the Leftovers with its two numbers, and one daily page a day', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const errors = watchErrors(page);
    await open(page);
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    await endTheStory(page);
    await page.getByTestId('door-back').click();
    await expect.poll(() => screenName(page)).toBe('back');
    await expect(page.getByTestId('back-leftovers-sub')).toContainText('1');

    // the Leftovers: 26 : 4 is 6, and 2 are left that nobody can share
    await page.getByTestId('back-leftovers').click();
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    const card = () =>
      page.evaluate(() => {
        const s = window.__cs.showing.value?.scene as unknown as {
          card: { value: { problem: string; step: string; tokens: string[] } | null };
          cut: { jar: number };
        };
        const v = s.card.value;
        return {
          sum: v?.problem ?? '',
          step: v?.step ?? '',
          tokens: v?.tokens.join(' ') ?? '',
          jar: s.cut.jar,
        };
      });
    let st = await untilReady(page);
    for (let n = 0; n < 40 && (await card()).sum !== 'rd:26:4'; n++) {
      await typeAnswer(page, st.expected as number);
      st = await untilReady(page);
    }
    expect((await card()).step).toBe('share');
    await typeAnswer(page, 6);
    st = await untilReady(page);
    expect(await card()).toMatchObject({ step: 'rest', tokens: '26 : 4 = 6 rest ?' });
    // a rest that could still be shared is not a rest: the same box is asked again
    await typeAnswer(page, 6);
    st = await untilReady(page);
    expect((await card()).step).toBe('rest');
    await typeAnswer(page, 2);
    st = await untilReady(page);
    // the two leftovers are in Stip's jar
    expect((await card()).jar).toBe(2);
    await playPage(page);
    await page.getByTestId('play-next').click();
    await expect.poll(() => screenName(page)).toBe('back');
    await expect(page.getByTestId('back-line')).toContainText('pot');
    await expect(page.getByTestId('back-leftovers-sub')).toContainText('2');
    expect(await page.evaluate(() => window.__cs.game.story.value.chapter6Done)).toEqual(['c6p1']);

    // today's page: once it is done the creatures know a second trick, Stip tells his joke, and the page waits for tomorrow
    await page.getByTestId('back-daily').click();
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    await playPage(page);
    await page.getByTestId('play-next').click();
    await expect.poll(() => screenName(page)).toBe('back');
    await expect(page.getByTestId('back-line')).toContainText('mop van de dag');
    await expect(page.getByTestId('back-line')).toContainText('Draai');
    await expect(page.getByTestId('back-daily')).toBeDisabled();
    expect(await page.evaluate(() => window.__cs.settings.value.tricks)).toBe(2);
    expect(errors).toEqual([]);
  });
});
