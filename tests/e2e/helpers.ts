import { expect, type Page } from '@playwright/test';
import { RELEASED } from '../../src/content/release';

/** Collects page errors so a test can assert there were none. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

/** What the test hooks give access to (see src/main.tsx). */
interface Hooks {
  ready: boolean;
  stage: {
    layout: {
      orientation: string;
      scale: number;
      page: { x: number; y: number; w: number; h: number };
      panel: { x: number; y: number; w: number; h: number };
    };
    fastForward(ms: number, stepMs?: number, each?: () => void): Promise<void>;
  };
  go(screen: unknown): void;
  skipIntro(lang?: 'nl' | 'en'): void;
  fakeUpdate(): void;
  fakeNewVersion(): void;
  updateWaiting(): boolean;
  settings: {
    value: {
      lang: string | null;
      intro: number;
      tricks: number;
      dailyDay: number;
      towerBest: number;
      homeworkDone: number;
      leftHanded: boolean;
      calm: boolean;
      notation: boolean;
      voiceRate: number;
      yawnAfter: number;
      endingSeen: boolean;
      today: { day: number; pages: number };
    };
  };
  game: {
    story: {
      value: {
        next: string | null;
        done: string[];
        ended: boolean;
        chapter6Done: string[];
        chapter6Early: boolean;
      };
    };
    learner: { value: { focusTables: number[]; pages: number; facts: Record<string, unknown> } };
    session: { value: unknown };
    tower: { value: { height: number; drops: number; ended: boolean } | null };
    /** The maths journey: the group in hand, and the pages that were painted to the end. */
    journey: { value: { group: number; done: Record<string, unknown> } };
  };
  /** Stip's homework: the sheet in hand. */
  homework: {
    value: {
      item: string;
      lines: { tokens: string[]; at: number; written: number }[];
      wrongLine: number;
      right: number;
      picked: number | null;
      wrongPicks: number;
      shown: boolean;
      solved: boolean;
    } | null;
  };
  played: string[];
  /** The store itself, for looking at what was really kept. Null in a browser without storage. */
  store: {
    readLog(): Promise<{ id: string }[]>;
    setMeta(key: string, value: unknown): Promise<void>;
    listDrawings(): Promise<{ id: string; kind: string; alive?: boolean; marks: unknown[] }[]>;
  } | null;
  setAnswerMs(ms: number | null): void;
  /** How long after a tap that changed the screen a second tap on the same spot is dropped. 0 under a test. */
  setEchoMs(ms: number): void;
  showing: { value: { screen: { name: string }; scene: Record<string, unknown> } | null };
}

declare global {
  interface Window {
    __cs: Hooks;
  }
}

/**
 * Opens the game and waits until it has read its saved data.
 * A browser that looks like an iPad in a Safari tab gets the install page first: step past it, as a visitor would.
 * A new game starts with the language choice and the first ten minutes; unless `intro` is asked for, the test
 * begins after them, on the cover.
 */
export async function open(
  page: Page,
  path = './',
  o: { intro?: boolean; lang?: 'nl' | 'en' } = {},
): Promise<void> {
  await page.goto(path);
  await settle(page, o);
}

/** Waits for the game to be up after a load or a reload, and steps past the install page. */
export async function settle(page: Page, o: { intro?: boolean; lang?: 'nl' | 'en' } = {}): Promise<void> {
  await page.waitForFunction(() => window.__cs?.ready === true && window.__cs.showing.value !== null);
  if ((await screenName(page)) === 'install') {
    await page.getByTestId('install-look').click();
    await expect.poll(() => screenName(page)).not.toBe('install');
  }
  const first = await screenName(page);
  if (!o.intro && (first === 'lang' || first === 'scene')) {
    await page.evaluate((lang) => window.__cs.skipIntro(lang), o.lang ?? 'nl');
    await expect.poll(() => screenName(page)).toBe('cover');
  }
}

export const screenName = (page: Page): Promise<string> =>
  page.evaluate(() => window.__cs.showing.value?.screen.name ?? '');

/** Client coordinates of a point given in page units. */
export async function at(page: Page, ux: number, uy: number): Promise<[number, number]> {
  return page.evaluate(
    ([x, y]) => {
      const l = window.__cs.stage.layout;
      return [l.page.x + (x as number) * l.scale, l.page.y + (y as number) * l.scale] as [number, number];
    },
    [ux, uy],
  );
}

/** One line drawn with the mouse through points given in page units. */
export async function mouseStroke(page: Page, pts: [number, number][]): Promise<void> {
  const first = await at(page, ...(pts[0] as [number, number]));
  await page.mouse.move(...first);
  await page.mouse.down();
  for (const p of pts.slice(1)) await page.mouse.move(...(await at(page, ...p)), { steps: 4 });
  await page.mouse.up();
}

export interface SynthOptions {
  /** Pressure for every sample, or one value per point. */
  pressure?: number | number[];
  /** Contact width in points. */
  width?: number;
  /** False leaves the pointer down. */
  lift?: boolean;
  id?: number;
}

/** A made-up pen or finger line, sent straight to the canvas as pointer events. Points are in page units. */
export async function synthStroke(
  page: Page,
  kind: 'pen' | 'touch',
  pts: [number, number][],
  o: SynthOptions = {},
): Promise<void> {
  const pressures = Array.isArray(o.pressure)
    ? o.pressure
    : pts.map(() => (o.pressure as number | undefined) ?? 0.5);
  await page.evaluate(
    ({ kind, pts, pressures, width, lift, id }) => {
      const c = document.getElementById('stage') as HTMLCanvasElement;
      const l = window.__cs.stage.layout;
      const fire = (type: string, p: number[], pressure: number) =>
        c.dispatchEvent(
          new PointerEvent(type, {
            pointerId: id,
            pointerType: kind,
            clientX: l.page.x + (p[0] as number) * l.scale,
            clientY: l.page.y + (p[1] as number) * l.scale,
            pressure,
            width,
            height: width,
            bubbles: true,
            cancelable: true,
            isPrimary: true,
          }),
        );
      fire('pointerdown', pts[0] as number[], pressures[0] as number);
      for (let i = 1; i < pts.length; i++) fire('pointermove', pts[i] as number[], pressures[i] as number);
      if (lift) fire('pointerup', pts[pts.length - 1] as number[], 0);
    },
    {
      kind,
      pts,
      pressures,
      width: o.width ?? 20,
      lift: o.lift ?? true,
      id: o.id ?? (kind === 'pen' ? 21 : 31),
    },
  );
}

/** A straight line of n points. */
export const lineOf = (x0: number, y0: number, x1: number, y1: number, n = 12): [number, number][] =>
  Array.from(
    { length: n },
    (_, i) => [x0 + ((x1 - x0) * i) / (n - 1), y0 + ((y1 - y0) * i) / (n - 1)] as [number, number],
  );

/** What is on the studio's page. */
export const drawingState = (page: Page) =>
  page.evaluate(() => {
    const scene = window.__cs.showing.value?.scene as unknown as {
      drawing: {
        id: string;
        marks: { k: string; tool?: string; p?: number[] }[];
        redo: unknown[];
        builtin: boolean;
        move: string;
      };
      capture: { penHasPressure: boolean };
    };
    const d = scene.drawing;
    let from = 0;
    d.marks.forEach((m, i) => {
      if (m.k === 'c') from = i + 1;
    });
    const visible = d.marks.slice(from);
    return {
      id: d.id,
      marks: d.marks.length,
      visible: visible.length,
      strokes: visible.filter((m) => m.k === 's').length,
      eyes: visible.filter((m) => m.k === 'e').length,
      redo: d.redo.length,
      builtin: d.builtin,
      move: d.move,
      penHasPressure: scene.capture.penHasPressure,
      lastPressures: (visible.filter((m) => m.k === 's').pop()?.p ?? []).filter((_, i) => i % 3 === 2),
    };
  });

/** Opens the studio on a drawing by its id. */
export async function openStudio(page: Page, id: string, kind = 'helper'): Promise<void> {
  await page.evaluate(
    ([id, kind]) =>
      window.__cs.go({ name: 'studio', id, kind, prompt: 'studio.free', back: { name: 'cover' } }),
    [id, kind],
  );
  await expect(page.getByTestId('studio')).toBeVisible();
}

/** A ring of points in page units, for a head or a body. */
const ring = (cx: number, cy: number, rx: number, ry: number, n = 18): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - 1.2;
    return [Math.round(cx + rx * Math.cos(a)), Math.round(cy + ry * Math.sin(a))] as [number, number];
  });

/** The limbs `drawPuppet` draws, each from its joint outward, in page units. */
export const PUPPET_LIMBS: Record<'armL' | 'armR' | 'legL' | 'legR', [number, number][]> = {
  armL: [
    [392, 468],
    [340, 560],
    [300, 650],
    [280, 640],
  ],
  armR: [
    [608, 468],
    [660, 560],
    [700, 650],
    [722, 640],
  ],
  legL: [
    [446, 686],
    [436, 800],
    [426, 896],
    [390, 900],
  ],
  legR: [
    [554, 686],
    [564, 800],
    [574, 896],
    [610, 900],
  ],
};

/**
 * Draws a puppet in the studio that is open, over the workshop's mannequin: a head with two eyes and a mouth,
 * a body, and two arms and two legs, each as a part of its own. Whatever was on the page is wiped first.
 * Leaves the workshop open, with the last leg in hand.
 */
export async function drawPuppet(page: Page): Promise<void> {
  await page.evaluate(() => {
    const scene = window.__cs.showing.value?.scene as unknown as { clear(): void };
    scene.clear();
  });
  if ((await page.getByTestId('puppet-parts').count()) === 0) await page.getByTestId('tool-puppet').click();
  await expect(page.getByTestId('puppet-parts')).toBeVisible();
  await page.getByTestId('part-body').click();
  await page.getByTestId('colour-10').click();
  await mouseStroke(page, ring(500, 290, 105, 105));
  await mouseStroke(page, ring(500, 545, 120, 150));
  await page.getByTestId('tool-eye').click();
  for (const x of [462, 538]) await page.mouse.click(...(await at(page, x, 270)));
  await page.getByTestId('tool-pen').click();
  await page.getByTestId('colour-0').click();
  await mouseStroke(page, [
    [460, 330],
    [500, 350],
    [540, 330],
  ]);
  for (const [part, pts] of Object.entries(PUPPET_LIMBS)) {
    await page.getByTestId(`part-${part}`).click();
    await mouseStroke(page, pts);
  }
}

/** Lets game time run on, however fast the machine is. */
export const fastForward = (page: Page, ms: number): Promise<void> =>
  page.evaluate((ms) => window.__cs.stage.fastForward(ms), ms);

/** Every mark of the drawing in the studio, as stored. */
export const marksOf = (page: Page): Promise<Record<string, unknown>[]> =>
  page.evaluate(() => {
    const scene = window.__cs.showing.value?.scene as unknown as {
      drawing: { marks: Record<string, unknown>[] };
    };
    return scene.drawing.marks;
  });

/** The story pages of the chapters the release list opens, in order, detours left out. */
export const releasedPages = (): string[] =>
  RELEASED.chapters
    .filter((c) => c > 0)
    .flatMap((c) => [`c${c}p1`, `c${c}p2`, `c${c}p3`, `c${c}p4`, `c${c}boss`]);

/** The first chapter the release list does not open yet (6 when the whole story is out). */
export const firstClosedChapter = (): number => Math.max(...RELEASED.chapters) + 1;

/** What the play screen shows right now. */
export const playState = (page: Page) =>
  page.evaluate(() => {
    const s = window.__cs.showing.value?.scene as unknown as {
      done: { value: unknown };
      busy: { value: boolean };
      typed: { value: string };
      dabs: { value: { planned: number; filled: number } };
      card: { value: { expected: number; tokens: string[]; step: string; shown: boolean } | null };
    };
    const v = s.card.value;
    return {
      done: !!s.done.value,
      busy: s.busy.value,
      typed: s.typed.value,
      dabs: s.dabs.value,
      expected: v ? v.expected : null,
      sum: v ? v.tokens.join(' ') : '',
      step: v ? v.step : '',
    };
  });

/** Makes everything on the stage play many times faster: for bots, which only want it to finish. */
export const speedUp = (page: Page, times = 40): Promise<void> =>
  page.evaluate((k) => {
    const stage = window.__cs.stage as unknown as { speed: number; drawEvery: number };
    stage.speed = k;
    // most frames are not drawn: a slow renderer (WebKit on a CI machine) must not set the pace
    stage.drawEvery = k > 1 ? 12 : 1;
  }, times);

/**
 * Lets whatever is being acted out on a page run to its end, skipping the pauses a tap would skip.
 * Returns what the page shows once it is ready for an answer, or painted. Use `speedUp` first.
 */
export async function untilReady(page: Page): Promise<Awaited<ReturnType<typeof playState>>> {
  await page.evaluate(async () => {
    const scene = window.__cs.showing.value?.scene as unknown as {
      done: { value: unknown };
      busy: { value: boolean };
      card: { value: unknown };
      tap(x: number, y: number): void;
    };
    for (let i = 0; i < 3000; i++) {
      if (scene.done.value || (!scene.busy.value && scene.card.value)) return;
      scene.tap(500, 500);
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error('the page never became ready for an answer');
  });
  return playState(page);
}

/** Types a number on the page's numpad and confirms it, the way the keys do. */
export async function typeAnswer(page: Page, n: number): Promise<void> {
  await page.evaluate((text) => {
    const s = window.__cs.showing.value?.scene as unknown as {
      digit(d: number): void;
      comma(): void;
      ok(): void;
    };
    // a decimal is typed with the comma key
    for (const d of text) {
      if (d === '.') s.comma();
      else s.digit(Number(d));
    }
    s.ok();
  }, String(n));
}

/**
 * Plays the page in hand to its end. `answer` decides what is typed for each step: by default the right number.
 * Returns how many numbers were confirmed.
 */
export async function playPage(
  page: Page,
  answer: (expected: number, n: number) => number = (e) => e,
): Promise<number> {
  for (let n = 0; n < 500; n++) {
    const st = await untilReady(page);
    if (st.done) return n;
    await typeAnswer(page, answer(st.expected as number, n));
  }
  throw new Error('the page did not end');
}
