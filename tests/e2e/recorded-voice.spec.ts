import { expect, type Page, test } from '@playwright/test';
import { clipId, pieces } from '../../src/i18n/clips';
import { en } from '../../src/i18n/en';
import { nl } from '../../src/i18n/nl';
import { bossClipId } from '../../src/i18n/said-by';
import { open, screenName, typeAnswer, untilReady, watchErrors } from './helpers';

interface VoiceHooks {
  saidClips: string[];
  voiceStored: { value: { lang: string; have: number; total: number } | null };
}
const hooks = (page: Page): Promise<{ said: string[]; stored: VoiceHooks['voiceStored']['value'] }> =>
  page.evaluate(() => {
    const cs = window.__cs as unknown as VoiceHooks;
    return { said: [...cs.saidClips], stored: cs.voiceStored.value };
  });

/** The files of the voice the game asked the server for. */
function watchVoiceFiles(page: Page): string[] {
  const asked: string[] = [];
  page.on('request', (r) => {
    if (/\/voice\/\w+\/.+\.aac$/.test(r.url())) asked.push(r.url());
  });
  return asked;
}

test.describe("Stip's recorded voice", () => {
  test('says the first lines of the story from its sound files, and keeps the files on the device', async ({
    page,
  }) => {
    test.slow();
    const errors = watchErrors(page);
    const asked = watchVoiceFiles(page);
    await open(page, './?debug&voice', { intro: true });
    expect(await screenName(page)).toBe('lang');
    await page.getByTestId('first-nl').click();
    await expect.poll(() => screenName(page)).toBe('scene');

    // the first line of the story is one sound file, whole
    const first = clipId(nl['intro.1']);
    await expect.poll(async () => (await hooks(page)).said, { timeout: 20_000 }).toContain(first);
    // and the device's own voice was not asked to say it
    expect(await page.evaluate(() => window.speechSynthesis?.speaking ?? false)).toBe(false);

    // every file of the Dutch voice ends up on the device, each fetched once
    await expect
      .poll(
        async () => {
          const s = (await hooks(page)).stored;
          return s !== null && s.lang === 'nl' && s.total > 0 && s.have === s.total;
        },
        { timeout: 120_000 },
      )
      .toBe(true);
    expect(asked).toEqual([...new Set(asked)]);
    expect(asked.length).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  test('what a boss says himself is heard in his own voice, between the lines of Stip', async ({ page }) => {
    test.slow();
    const errors = watchErrors(page);
    await open(page, './?debug&voice');
    const lang = await page.evaluate(() => document.documentElement.lang);
    const lines = lang === 'en' ? en : nl;
    await page.evaluate(() => window.__cs.go({ name: 'scene', id: 'ending' }));
    await expect
      .poll(async () => (await hooks(page)).said, { timeout: 20_000 })
      .toContain(clipId(lines['ending.1']));
    await page.getByTestId('scene-next').click();
    await expect
      .poll(async () => (await hooks(page)).said, { timeout: 20_000 })
      .toContain(bossClipId('eraser', lines['ending.2']));
    expect((await hooks(page)).said).not.toContain(clipId(lines['ending.2']));
    expect(errors).toEqual([]);
  });

  test('talks in English too: the first line of the story comes from its sound file', async ({ page }) => {
    test.slow();
    const errors = watchErrors(page);
    await open(page, './?debug&voice', { intro: true });
    await page.getByTestId('first-en').click();
    await expect.poll(() => screenName(page)).toBe('scene');
    const first = clipId(en['intro.1']);
    await expect.poll(async () => (await hooks(page)).said, { timeout: 20_000 }).toContain(first);
    expect(await page.evaluate(() => window.speechSynthesis?.speaking ?? false)).toBe(false);
    // and it is the English voice that is being kept on the device
    await expect.poll(async () => (await hooks(page)).stored?.lang, { timeout: 20_000 }).toBe('en');
    expect(errors).toEqual([]);
  });

  test('still talks without a network, once its files are on the device', async ({ page, context }) => {
    test.slow();
    await open(page, './?debug&voice');
    await expect
      .poll(
        async () => {
          const s = (await hooks(page)).stored;
          return s !== null && s.total > 0 && s.have === s.total;
        },
        { timeout: 120_000 },
      )
      .toBe(true);
    // the game itself is on the device too by now
    await page.evaluate(() => navigator.serviceWorker?.ready.then(() => true));
    await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(() => window.__cs?.ready === true && window.__cs.showing.value !== null);
    // a touch, so that sound may start; then the story's villain scene, whose lines are whole sound files
    await page.mouse.click(5, 5);
    await page.evaluate(() => window.__cs.go({ name: 'scene', id: 'eraser' }));
    const line = clipId(nl['eraser.1']);
    await expect.poll(async () => (await hooks(page)).said, { timeout: 20_000 }).toContain(line);
  });

  test('reads out what to draw, and the bubbles of the other screens beside a page', async ({ page }) => {
    test.slow();
    await open(page, './?debug&voice');
    // a touch, so that sound may start
    await page.mouse.click(5, 5);
    const says = (text: string) =>
      expect.poll(async () => (await hooks(page)).said, { timeout: 20_000 }).toContain(clipId(text));
    await page.evaluate(() =>
      window.__cs.go({
        name: 'studio',
        id: 'c2.fish',
        kind: 'prop',
        prompt: 'studio.c2p3',
        back: { name: 'cover' },
      }),
    );
    await expect(page.getByTestId('studio-prompt')).toContainText(nl['studio.c2p3']);
    await says(nl['studio.c2p3']);
    await page.evaluate(() => window.__cs.go({ name: 'workshop' }));
    await says(nl['workshop.hello']);
    await page.evaluate(() => window.__cs.go({ name: 'pages' }));
    await expect(page.getByTestId('pages-line')).toBeVisible();
    await expect
      .poll(async () => (await hooks(page)).said, { timeout: 20_000 })
      .toContain(clipId((await page.getByTestId('pages-line').innerText()).trim()));
    // the joke of the day is said whole behind the line before it, whichever joke it is
    await page.evaluate(() => window.__cs.go({ name: 'back', news: { daily: true } }));
    await says(nl['back.daily.done']);
    const jokes = Object.entries(nl).flatMap(([k, v]) => (k.startsWith('joke.') ? [clipId(v)] : []));
    await expect
      .poll(async () => (await hooks(page)).said.some((id) => jokes.includes(id)), { timeout: 20_000 })
      .toBe(true);
  });

  test('says the words of a sum and leaves its numbers on the page', async ({ page }) => {
    test.slow();
    await open(page, './?debug&voice&page=c1p1');
    // a touch, so that sound may start
    await page.mouse.click(5, 5);
    // a wrong answer and then right ones: Stip has something to say about each
    let st = await untilReady(page);
    await typeAnswer(page, (st.expected as number) + 1);
    for (let i = 0; i < 4; i++) {
      st = await untilReady(page);
      if (st.done) break;
      await typeAnswer(page, st.expected as number);
    }
    await expect.poll(async () => (await hooks(page)).said.length, { timeout: 30_000 }).toBeGreaterThan(1);
    // every clip that was played is a piece of the game's text without a number in it
    const known = new Set<string>();
    for (const text of Object.values(nl)) {
      known.add(clipId(text));
      for (const piece of pieces(text.replace(/\{\w+\}/g, '0'))) known.add(clipId(piece));
    }
    for (const id of (await hooks(page)).said) expect(known.has(id)).toBe(true);
    // and the device's own voice said nothing
    expect(await page.evaluate(() => window.speechSynthesis?.speaking ?? false)).toBe(false);
  });

  test('is on the grown-ups page: which voice talks, and that it was made by a computer', async ({
    page,
  }) => {
    await open(page, './?debug&voice');
    await page.evaluate(() => window.__cs.go({ name: 'parent' }));
    await expect(page.getByTestId('voice-own-why')).toContainText('computer');
    await expect(page.getByTestId('set-voice-name')).toHaveValue('');
    await expect(page.getByTestId('set-voice-name').locator('option').first()).toHaveText(
      nl['parent.sound.own'],
    );
    // a recording has one pace
    await expect(page.getByTestId('set-rate-1')).toHaveCount(0);
    // the speech test plays the recorded line and tells how it ended
    await page.getByTestId('about-speech').click();
    await expect(page.getByTestId('about-speech-result')).toBeVisible({ timeout: 20_000 });
    expect((await hooks(page)).said).toContain(clipId(nl['parent.about.speech.line']));
  });
});
