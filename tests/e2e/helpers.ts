import { expect, type Page } from '@playwright/test';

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
    layout: { orientation: string; scale: number; page: { x: number; y: number; w: number; h: number } };
    fastForward(ms: number): Promise<void>;
  };
  go(screen: unknown): void;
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
 */
export async function open(page: Page, path = './'): Promise<void> {
  await page.goto(path);
  await settle(page);
}

/** Waits for the game to be up after a load or a reload, and steps past the install page. */
export async function settle(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__cs?.ready === true && window.__cs.showing.value !== null);
  if ((await screenName(page)) === 'install') {
    await page.getByTestId('install-look').click();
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
