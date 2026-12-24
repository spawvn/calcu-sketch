import { expect, type Page, test } from '@playwright/test';
import { open, playState, typeAnswer } from './helpers';

interface Spoken {
  text: string;
  start: number;
  end: number | null;
  cut: boolean;
}

/**
 * A voice in place of the browser's own: it takes longer over a line than the line takes to read, as a real
 * voice does over a line with numbers in it, and it keeps a diary of what it said and what was cut off.
 */
async function slowVoice(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const diary: { text: string; start: number; end: number | null; cut: boolean }[] = [];
    type Line = { text: string; onend: (() => void) | null; onerror: (() => void) | null };
    let now: { row: (typeof diary)[number]; timer: number; line: Line } | null = null;
    const voice = {
      speaking: false,
      pending: false,
      paused: false,
      getVoices: () => [],
      addEventListener() {},
      removeEventListener() {},
      resume() {},
      speak(line: Line) {
        const row = { text: line.text, start: performance.now(), end: null as number | null, cut: false };
        diary.push(row);
        voice.speaking = true;
        const timer = window.setTimeout(
          () => {
            row.end = performance.now();
            voice.speaking = false;
            now = null;
            line.onend?.();
          },
          1200 + line.text.length * 80,
        );
        now = { row, timer, line };
      },
      cancel() {
        if (!now) return;
        const was = now;
        now = null;
        window.clearTimeout(was.timer);
        was.row.end = performance.now();
        was.row.cut = true;
        voice.speaking = false;
        was.line.onerror?.();
      },
    };
    class Utterance {
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      voice = null;
      lang = '';
      pitch = 1;
      rate = 1;
      volume = 1;
      constructor(public text: string) {}
    }
    Object.defineProperty(window, 'speechSynthesis', { value: voice, configurable: true });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance, configurable: true });
    (window as unknown as { __voice: typeof diary }).__voice = diary;
  });
}

const diaryOf = (page: Page): Promise<Spoken[]> =>
  page.evaluate(() => (window as unknown as { __voice: Spoken[] }).__voice.map((r) => ({ ...r })));

/** Waits, without touching the page, until it wants an answer and the voice has nothing more to say. */
async function quietAndReady(page: Page): Promise<Awaited<ReturnType<typeof playState>>> {
  let calm = 0;
  await expect
    .poll(
      async () => {
        const st = await playState(page);
        const talking = (await diaryOf(page)).some((r) => r.end === null);
        calm = !talking && (st.done || (!st.busy && st.expected !== null)) ? calm + 1 : 0;
        // twice in a row: a line that waited its turn starts a moment after the one before it ends
        return calm >= 2;
      },
      { timeout: 40_000, intervals: [250] },
    )
    .toBe(true);
  return playState(page);
}

test.describe('the voice', () => {
  test('is never cut off by the game itself: a line waits for the one before it', async ({ page }) => {
    test.slow();
    const wrong: string[] = [];
    page.on('pageerror', (e) => wrong.push(String(e)));
    await slowVoice(page);
    await open(page, './?debug&page=g6-num-line1');

    // the page's first words are said to their end before the first question is read out
    await expect.poll(async () => (await diaryOf(page)).length, { timeout: 30_000 }).toBeGreaterThan(1);
    const [intro, question] = await diaryOf(page);
    expect(intro?.cut).toBe(false);
    expect(question?.start).toBeGreaterThanOrEqual(intro?.end ?? Number.POSITIVE_INFINITY);

    // a wrong number: Stip says what he has to say about it, and nothing cuts in
    let st = await quietAndReady(page);
    await typeAnswer(page, (st.expected as number) + 1);
    st = await quietAndReady(page);

    // right answers, each given when the voice is silent: "Well done!" is over before the next question
    for (let i = 0; i < 4 && !st.done; i++) {
      await typeAnswer(page, st.expected as number);
      st = await quietAndReady(page);
    }

    const said = await diaryOf(page);
    expect(said.length).toBeGreaterThan(4);
    // the player never spoke through a line, so nothing may have been cut
    expect(said.filter((r) => r.cut).map((r) => r.text)).toEqual([]);
    for (let i = 1; i < said.length; i++) {
      expect(said[i]?.start).toBeGreaterThanOrEqual(said[i - 1]?.end ?? Number.POSITIVE_INFINITY);
    }
    // and the voice was given words, not the signs of a sum it cannot say
    expect(said.map((r) => r.text).filter((text) => /−|≈|\d\/\d|(^|\s):\s/.test(text))).toEqual([]);
    expect(wrong).toEqual([]);
  });

  test('stops for the player: an answer cuts the question off, and a tap ends the wait for a line', async ({
    page,
  }) => {
    test.slow();
    await slowVoice(page);
    await open(page, './?debug&page=g6-num-line1');
    await expect.poll(async () => (await diaryOf(page)).length).toBe(1);
    // a tap on the page while Stip is on the page's first words: the sum comes, and he stops
    await page.evaluate(() => {
      const scene = window.__cs.showing.value?.scene as unknown as { tap(x: number, y: number): void };
      scene.tap(500, 500);
    });
    await expect.poll(async () => (await diaryOf(page))[0]?.cut).toBe(true);
    await expect.poll(async () => (await playState(page)).expected).not.toBeNull();
    await expect.poll(async () => (await diaryOf(page)).length).toBeGreaterThan(1);

    // the answer is typed while the question is still being read: the reading stops at once
    const st = await playState(page);
    const before = (await diaryOf(page)).length;
    expect((await diaryOf(page))[before - 1]?.end).toBeNull();
    await typeAnswer(page, st.expected as number);
    expect((await diaryOf(page))[before - 1]?.cut).toBe(true);
  });
});
