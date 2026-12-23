/**
 * The picture tour: every kind of screen, photographed at the iPad's size in both orientations and both
 * languages, and the key screens at the odd sizes of docs/PLAN.md §6.5. It is not a test of anything: it
 * makes the pictures that are looked at by eye before a release. Run it with
 * `TOUR=<folder> npx playwright test tests/e2e/tour.spec.ts --project=chromium`.
 *
 * With `TOUR_DOCS=1` it writes only the pictures of docs/HANDOVER.md's tour, smaller and as JPEG:
 * `TOUR=docs/tour TOUR_DOCS=1 npx playwright test tests/e2e/tour.spec.ts --project=chromium`.
 * Every drawing in them is a stand-in the game draws itself, and the player is a script.
 */
import { mkdirSync } from 'node:fs';
import { type Browser, expect, type Page, test } from '@playwright/test';
import { drawPuppet, fastForward, mouseStroke, open, speedUp, typeAnswer, untilReady } from './helpers';

const OUT = process.env.TOUR ?? '';
const DOCS = process.env.TOUR_DOCS === '1';

/** The pictures of the handover's tour, by variant. */
const DOCS_SET: Record<string, string[]> = {
  'land-nl': [
    'cover',
    'language',
    'install',
    'map-start',
    'stamp-wrong',
    'boats',
    'cheese',
    'cut',
    'cut-unfair',
    'share-too-big',
    'total-with-layout',
    'evil-eraser',
    'ending',
    'map-end',
    'back-pages',
    'creature-club',
    'leftovers',
    'workshop',
    'workshop-cut',
    'workshop-tamed',
    'tower-high',
    'tower-landed',
    'homework-found',
    'homework-right',
    'studio',
    'puppet-workshop',
    'puppet-waves',
    'my-pages',
    'parent',
    'parent-grid',
    'parent-settings',
  ],
  'port-nl': [
    'cover',
    'cut',
    'total-with-layout',
    'workshop',
    'tower-high',
    'homework-found',
    'studio',
    'puppet-workshop',
  ],
  'land-en': [
    'cover',
    'map-start',
    'cut',
    'back-pages',
    'workshop',
    'workshop-cut',
    'tower-high',
    'homework-found',
    'puppet-workshop',
    'parent',
  ],
};

interface Variant {
  name: string;
  w: number;
  h: number;
  lang: 'nl' | 'en';
  full: boolean;
}

const VARIANTS: Variant[] = [
  { name: 'land-nl', w: 1180, h: 820, lang: 'nl', full: true },
  { name: 'port-nl', w: 820, h: 1180, lang: 'nl', full: true },
  { name: 'land-en', w: 1180, h: 820, lang: 'en', full: true },
  { name: 'port-en', w: 820, h: 1180, lang: 'en', full: false },
  { name: 'small', w: 1024, h: 768, lang: 'nl', full: false },
  { name: 'large', w: 1366, h: 1024, lang: 'nl', full: false },
  { name: 'odd-1133x692', w: 1133, h: 692, lang: 'nl', full: false },
  { name: 'odd-1280x690', w: 1280, h: 690, lang: 'en', full: false },
  { name: 'odd-600x800', w: 600, h: 800, lang: 'nl', full: false },
];

const go = (page: Page, screen: unknown): Promise<void> =>
  page.evaluate((s) => window.__cs.go(s), screen).then(() => page.waitForTimeout(350));

const card = (page: Page) =>
  page.evaluate(() => {
    const s = window.__cs.showing.value?.scene as unknown as {
      card: {
        value: {
          step: string;
          tokens: string[];
          expected: number;
          division: { whole: number; divisor: number; monster: { left: number } } | null;
        } | null;
      };
    };
    const v = s.card.value;
    return v
      ? {
          sum: v.tokens.join(' '),
          step: v.step,
          expected: v.expected,
          whole: v.division?.whole ?? 0,
          divisor: v.division?.divisor ?? 0,
          left: v.division?.monster.left ?? 0,
        }
      : null;
  });

/** Opens a page and lets its opening play out. */
async function play(page: Page, id: string): Promise<void> {
  await go(page, { name: 'play', page: id });
  await speedUp(page, 12);
  await untilReady(page);
}

/** Answers right until the step in hand is one of these, or the page ends. */
async function until(
  page: Page,
  steps: string[],
  needDivision = false,
  sum: RegExp | null = null,
): Promise<boolean> {
  for (let i = 0; i < 80; i++) {
    const st = await untilReady(page);
    if (st.done) return false;
    const c = await card(page);
    if (c && steps.includes(c.step) && (!needDivision || c.whole > 0) && (!sum || sum.test(c.sum)))
      return true;
    await typeAnswer(page, st.expected as number);
  }
  return false;
}

/** Types a wrong number at normal speed and stops the act-out part of the way through. */
async function actOut(page: Page, typed: number, afterMs: number): Promise<void> {
  await speedUp(page, 1);
  await typeAnswer(page, typed);
  await fastForward(page, afterMs);
  await page.waitForTimeout(60);
}

async function tour(browser: Browser, v: Variant): Promise<void> {
  const context = await browser.newContext({
    viewport: { width: v.w, height: v.h },
    // the handover's pictures are three quarters of the size: they are for reading, not for measuring
    deviceScaleFactor: DOCS ? 0.75 : 1,
    baseURL: test.info().project.use.baseURL,
  });
  const page = await context.newPage();
  await open(page, './', { lang: v.lang });
  let n = 0;
  // a picture is taken at normal speed with every frame drawn, after the page turn has ended
  const shot = async (name: string, settle = 500): Promise<void> => {
    n++;
    if (DOCS && !DOCS_SET[v.name]?.includes(name)) return;
    await speedUp(page, 1);
    await page.waitForTimeout(settle);
    // little movements are stilled for the picture: what came in has arrived, and Stip is not caught blinking
    if (DOCS)
      await page.screenshot({
        path: `${OUT}/${v.name}-${name}.jpg`,
        type: 'jpeg',
        quality: 72,
        animations: 'disabled',
      });
    else
      await page.screenshot({
        path: `${OUT}/${v.name}/${String(n).padStart(2, '0')}-${name}.png`,
        animations: 'disabled',
      });
    await speedUp(page, 12);
  };
  // an answer typed at once counts as a slip of the finger: the tour wants the real act-outs
  await page.evaluate(() => window.__cs.setAnswerMs(2500));
  // the map is first seen after the prologue
  await page.evaluate(() => {
    const g = window.__cs.game;
    g.story.value = { ...g.story.value, next: 'c1p1', done: ['p0'] };
  });
  mkdirSync(DOCS ? OUT : `${OUT}/${v.name}`, { recursive: true });
  const endStory = () =>
    page.evaluate(() => {
      const g = window.__cs.game;
      const done = ['p0'];
      for (let c = 1; c <= 5; c++) for (const p of ['p1', 'p2', 'p3', 'p4', 'boss']) done.push(`c${c}${p}`);
      g.story.value = { ...g.story.value, ended: true, next: null, done };
    });

  await go(page, { name: 'cover' });
  await shot('cover', 900);
  if (v.full) {
    await go(page, { name: 'lang' });
    await shot('language');
    await go(page, { name: 'install' });
    await shot('install');
    await go(page, { name: 'map' });
    await shot('map-start', 900);

    await play(page, 'c1p1');
    await shot('stamp');
    const st = await untilReady(page);
    await actOut(page, (st.expected as number) + 3, 1100);
    await shot('stamp-wrong');
    await speedUp(page, 12);

    await play(page, 'c2p1');
    // pancakes to share out between the boats, and the stacks of ten of the cheese market
    await until(page, ['fact', 'answer'], false, /:/);
    await shot('boats');
    await play(page, 'c3p1');
    await until(page, ['fact', 'answer'], false, /\d0/);
    await shot('cheese');
  }

  // Cut & Share, with every kind of wrong number
  await play(page, 'c4p2');
  if (await until(page, ['cut'], true)) {
    await shot('cut');
    if (v.full) {
      const c = await card(page);
      if (c) {
        await actOut(page, c.whole + 8, 1000);
        await shot('cut-too-big');
        await speedUp(page, 12);
        await untilReady(page);
        await actOut(page, c.divisor + 1, 3200);
        await shot('cut-unfair');
        await speedUp(page, 12);
      }
    }
    let st = await untilReady(page);
    await typeAnswer(page, st.expected as number);
    if (await until(page, ['share'], true)) {
      if (v.full) {
        st = await untilReady(page);
        await actOut(page, (st.expected as number) + 2, 1500);
        await shot('share-too-big');
        await speedUp(page, 12);
      }
      if (await until(page, ['total'], true)) await shot('total-with-layout');
    }
  }

  if (v.full) {
    await play(page, 'c5boss');
    await shot('evil-eraser');
    await endStory();
    await go(page, { name: 'scene', id: 'ending' });
    await page.waitForTimeout(1800);
    await shot('ending');
  } else await endStory();
  await go(page, { name: 'map' });
  await page.waitForTimeout(900);
  await shot('map-end');

  await go(page, { name: 'back' });
  await shot('back-pages');
  if (v.full) {
    await go(page, { name: 'club' });
    await page.waitForTimeout(900);
    await page.evaluate(() => {
      const s = window.__cs.showing.value?.scene as unknown as { pokeAt(i: number): void } | undefined;
      s?.pokeAt(1);
    });
    await page.waitForTimeout(260);
    await shot('creature-club');

    await play(page, 'c6p1');
    if (await until(page, ['rest'])) {
      await shot('leftovers');
      await actOut(page, 6, 1500);
      await shot('rest-too-big');
      await speedUp(page, 12);
    }
    await play(page, 'daily');
    await shot('daily-page');
  }

  // the Monster Workshop: an empty bench, a stand-in monster, its cake being cut, and the monster tamed
  await go(page, { name: 'workshop' });
  await page.waitForTimeout(500);
  if (v.full) await shot('workshop-empty');
  await page.getByTestId('workshop-draw').click();
  await page.waitForTimeout(600);
  await page.getByTestId('tool-marker').click();
  await page.getByTestId('colour-8').click();
  for (const [rx, ry] of [
    [230, 200],
    [150, 130],
    [70, 60],
  ] as const)
    await mouseStroke(
      page,
      Array.from({ length: 37 }, (_, i) => {
        const a = (i / 36) * Math.PI * 2;
        const k = rx > 200 ? 1 + 0.08 * Math.sin(a * 7) : 1;
        return [500 + Math.cos(a) * rx * k, 520 + Math.sin(a) * ry * k] as [number, number];
      }),
    );
  await page.getByTestId('tool-pen').click();
  await page.getByTestId('colour-0').click();
  await mouseStroke(page, [
    [400, 620],
    [450, 660],
    [550, 660],
    [600, 620],
  ]);
  await mouseStroke(page, [
    [360, 340],
    [300, 240],
  ]);
  await mouseStroke(page, [
    [640, 340],
    [700, 240],
  ]);
  await page.getByTestId('tool-eye').click();
  await mouseStroke(page, [
    [430, 470],
    [430, 470],
  ]);
  await mouseStroke(page, [
    [570, 470],
    [570, 470],
  ]);
  if (v.full) await shot('workshop-studio');
  await page.getByTestId('done').click();
  await page.waitForTimeout(600);
  await shot('workshop', 700);
  if (v.full) {
    await page.getByTestId('workshop-giant').click();
    await page.waitForTimeout(400);
    await speedUp(page, 12);
    await untilReady(page);
    await shot('workshop-play');
    let st = await untilReady(page);
    await typeAnswer(page, st.expected as number);
    st = await untilReady(page);
    await typeAnswer(page, st.expected as number);
    await untilReady(page);
    await shot('workshop-cut');
    await until(page, ['never']);
    await shot('workshop-tamed', 1400);
    await page.getByTestId('play-next').click();
    await page.waitForTimeout(900);
    await shot('workshop-after', 900);
  }
  // the Ink Tower: the first floor, high up with a drop gone, the parachute, and the landing
  await play(page, 'tower');
  await shot('tower');
  if (v.full) {
    for (let i = 0; i < 12; i++) {
      const st = await untilReady(page);
      await typeAnswer(page, st.expected as number);
    }
    let st = await untilReady(page);
    await actOut(page, (st.expected as number) + 1, 400);
    await speedUp(page, 12);
    st = await untilReady(page);
    await typeAnswer(page, st.expected as number);
    await untilReady(page);
    await shot('tower-high');
    for (let i = 0; i < 30; i++) {
      st = await untilReady(page);
      if (st.done) break;
      // the last wrong number is typed at normal speed, to catch the parachute in the air
      const last = await page.evaluate(() => {
        const s = window.__cs.showing.value?.scene as unknown as { towerClimb: { drops: number } };
        return s.towerClimb.drops === 0;
      });
      if (last) {
        await speedUp(page, 1);
        await typeAnswer(page, (st.expected as number) + 1);
        await page.evaluate(async () => {
          const s = window.__cs.showing.value?.scene as unknown as {
            towerClimb: { at: number; chute: number };
            tap(x: number, y: number): void;
          };
          const from = s.towerClimb.at;
          for (let n = 0; n < 900; n++) {
            if (s.towerClimb.chute >= 1 && s.towerClimb.at < from * 0.7) return;
            s.tap(500, 500);
            await new Promise((r) => setTimeout(r, 20));
          }
        });
        await shot('tower-fall', 0);
      } else await typeAnswer(page, (st.expected as number) + 1);
    }
    await untilReady(page);
    await shot('tower-landed', 900);
  }

  // Stip's homework: the sheet, a line ticked and the slip found with a number typed, the sheet put right
  await go(page, { name: 'homework' });
  await page.getByTestId('homework').waitFor();
  await shot('homework');
  if (v.full) {
    const h = await page.evaluate(() => {
      const s = window.__cs.homework.value;
      if (!s) throw new Error('no sheet');
      return { wrongLine: s.wrongLine, right: s.right };
    });
    const key = (k: string) => page.getByTestId('numpad').locator(`[data-key="${k}"]`).click();
    await page.getByTestId(`hw-line-${h.wrongLine === 0 ? 1 : 0}`).click();
    await page.getByTestId(`hw-line-${h.wrongLine}`).click();
    for (const d of String(h.right)) await key(d);
    await shot('homework-found');
    await key('ok');
    await shot('homework-right', 900);
  }

  await go(page, {
    name: 'studio',
    id: 'free-tour',
    kind: 'free',
    prompt: 'studio.free',
    back: { name: 'cover' },
  });
  await page.waitForTimeout(700);
  // a face with two legs, in page units: a stand-in, like every drawing in these pictures
  await mouseStroke(page, [
    [300, 460],
    [340, 330],
    [470, 280],
    [610, 330],
    [650, 460],
    [610, 600],
    [470, 650],
    [340, 600],
    [300, 460],
  ]);
  await mouseStroke(page, [
    [400, 520],
    [470, 570],
    [540, 520],
  ]);
  await mouseStroke(page, [
    [390, 640],
    [370, 780],
  ]);
  await mouseStroke(page, [
    [560, 640],
    [580, 780],
  ]);
  await shot('studio');

  // the puppet workshop: the hero drawn again, part by part over the mannequin
  await go(page, {
    name: 'studio',
    id: 'hero',
    kind: 'hero',
    prompt: 'studio.hero',
    back: { name: 'cover' },
  });
  await expect(page.getByTestId('studio')).toBeVisible();
  await drawPuppet(page);
  await shot('puppet-workshop');
  if (v.full) {
    // closing the workshop: the puppet walks a little way and waves
    await speedUp(page, 1);
    await page.getByTestId('tool-puppet').click();
    await page.waitForFunction(() => {
      const scene = window.__cs.showing.value?.scene as unknown as {
        sprite: { pose: { armL?: number } } | null;
      };
      return Math.abs(scene.sprite?.pose.armL ?? 0) > 1.6;
    });
    await shot('puppet-waves', 0);
    await page.waitForFunction(() => {
      const scene = window.__cs.showing.value?.scene as unknown as { busy: { value: boolean } };
      return !scene.busy.value;
    });
  }
  if (v.full) {
    await go(page, { name: 'pages' });
    await shot('my-pages', 900);
  }

  await go(page, { name: 'parent' });
  await shot('parent');
  if (v.full) {
    for (const [id, name] of [
      ['p-grid', 'parent-grid'],
      ['p-settings', 'parent-settings'],
      ['p-story', 'parent-story'],
    ] as const) {
      await page.evaluate((id) => document.getElementById(id)?.scrollIntoView(), id);
      await page.waitForTimeout(120);
      await shot(name);
    }
  }
  await context.close();
}

test('the picture tour', async ({ browser, browserName }) => {
  test.skip(!OUT, 'run with TOUR=<folder> to make the pictures');
  test.skip(browserName !== 'chromium', 'one browser is enough for pictures');
  test.setTimeout(900_000);
  for (const v of VARIANTS) if (!DOCS || DOCS_SET[v.name]) await tour(browser, v);
});
