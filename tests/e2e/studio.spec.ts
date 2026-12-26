import { expect, test } from '@playwright/test';
import {
  drawingState,
  fastForward,
  lineOf,
  marksOf,
  mouseStroke,
  open,
  openStudio,
  screenName,
  settle,
  synthStroke,
  watchErrors,
} from './helpers';

test.describe('the drawing studio', () => {
  test('draws, undoes, redoes and clears with a press-and-hold', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page);
    await openStudio(page, 'helper');
    await expect(page.getByTestId('undo')).toBeDisabled();
    await mouseStroke(page, lineOf(200, 200, 600, 300));
    await mouseStroke(page, lineOf(200, 400, 600, 500));
    expect(await drawingState(page)).toMatchObject({ strokes: 2, redo: 0 });

    await page.getByTestId('undo').click();
    expect(await drawingState(page)).toMatchObject({ strokes: 1, redo: 1 });
    await page.getByTestId('redo').click();
    expect(await drawingState(page)).toMatchObject({ strokes: 2, redo: 0 });

    // a quick tap on "clear" does nothing: it wants a press-and-hold
    await page.getByTestId('clear').click();
    expect((await drawingState(page)).strokes).toBe(2);
    const box = await page.getByTestId('clear').boundingBox();
    if (!box) throw new Error('no clear button');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await expect.poll(async () => (await drawingState(page)).visible).toBe(0);
    await page.mouse.up();
    // and one "undo" brings everything back
    await page.getByTestId('undo').click();
    expect((await drawingState(page)).strokes).toBe(2);
    expect(errors).toEqual([]);
  });

  test('marker, eraser, eyes, colours and sizes all leave their marks', async ({ page }) => {
    await open(page);
    await openStudio(page, 'helper');
    await page.getByTestId('tool-marker').click();
    await page.getByTestId('colour-9').click();
    await page.getByTestId('size-2').click();
    await mouseStroke(page, lineOf(300, 300, 700, 320));
    await page.getByTestId('tool-eraser').click();
    await mouseStroke(page, lineOf(500, 200, 500, 420));
    await page.getByTestId('tool-eye').click();
    await mouseStroke(page, [
      [400, 600],
      [400, 600],
    ]);
    await mouseStroke(page, lineOf(600, 600, 660, 600, 4));
    const marks = await marksOf(page);
    expect(marks.map((m) => m.k)).toEqual(['s', 's', 'e', 'e']);
    expect(marks[0]).toMatchObject({ tool: 'marker', c: 9, w: 54 });
    expect(marks[1]).toMatchObject({ tool: 'eraser' });
    expect(marks[2]).toMatchObject({ r: 30 });
    // dragging sets the size of an eye
    expect(marks[3]?.r as number).toBeGreaterThan(50);
    // choosing a colour while rubbing out goes back to the pen
    await page.getByTestId('tool-eraser').click();
    await page.getByTestId('colour-3').click();
    await expect(page.getByTestId('tool-pen')).toHaveAttribute('aria-pressed', 'true');
  });

  test('a stroke is kept even when the page goes away the moment it ends', async ({ page }) => {
    await open(page);
    await openStudio(page, 'helper');
    await mouseStroke(page, lineOf(200, 200, 700, 700));
    await page.reload();
    await settle(page);
    await openStudio(page, 'helper');
    expect(await drawingState(page)).toMatchObject({ id: 'helper', strokes: 1 });
    // and so is what was undone: it can still be redone after a restart
    await page.getByTestId('undo').click();
    await page.reload();
    await settle(page);
    await openStudio(page, 'helper');
    expect(await drawingState(page)).toMatchObject({ strokes: 0, redo: 1 });
  });

  test('pen and fingers: the latch, its badge, palms and cancelled lines', async ({ page }) => {
    await open(page);
    await openStudio(page, 'helper');
    // a finger draws
    await synthStroke(page, 'touch', lineOf(100, 100, 300, 100));
    expect((await drawingState(page)).strokes).toBe(1);
    await expect(page.getByTestId('pen-only')).toHaveCount(0);

    // a palm lands, then the pen: the palm's line is thrown away, the pen's is kept
    await synthStroke(page, 'touch', lineOf(700, 800, 720, 820, 4), { lift: false, width: 30, id: 41 });
    await synthStroke(page, 'pen', lineOf(100, 300, 400, 300));
    expect((await drawingState(page)).strokes).toBe(2);
    await page.evaluate(() => {
      document
        .getElementById('stage')
        ?.dispatchEvent(
          new PointerEvent('pointerup', { pointerId: 41, pointerType: 'touch', bubbles: true }),
        );
    });
    expect((await drawingState(page)).strokes).toBe(2);

    // now only the pencil draws, and the badge says so
    await expect(page.getByTestId('pen-only')).toBeVisible();
    await synthStroke(page, 'touch', lineOf(100, 500, 300, 500));
    expect((await drawingState(page)).strokes).toBe(2);
    // buttons still answer to fingers; a tap on the badge gives fingers the page back
    await page.getByTestId('pen-only').click();
    await expect(page.getByTestId('pen-only')).toHaveCount(0);
    await synthStroke(page, 'touch', lineOf(100, 500, 300, 500));
    expect((await drawingState(page)).strokes).toBe(3);

    // a line the system takes away leaves nothing
    await synthStroke(page, 'touch', lineOf(100, 700, 300, 700), { lift: false, id: 51 });
    await page.evaluate(() => {
      document
        .getElementById('stage')
        ?.dispatchEvent(
          new PointerEvent('pointercancel', { pointerId: 51, pointerType: 'touch', bubbles: true }),
        );
    });
    expect((await drawingState(page)).strokes).toBe(3);
  });

  test('eyes come from the pencil too when the hand that holds it rests on the page', async ({ page }) => {
    await open(page);
    await openStudio(page, 'helper');
    await page.getByTestId('tool-eye').click();
    // the hand lands first, then the pen: the eye stands where the pen was
    await synthStroke(page, 'touch', lineOf(800, 900, 802, 902, 2), { lift: false, width: 120, id: 61 });
    await synthStroke(page, 'pen', lineOf(300, 300, 302, 300, 2));
    expect(await marksOf(page)).toMatchObject([{ k: 'e', x: 300, y: 300 }]);
    await page.evaluate(() => {
      document
        .getElementById('stage')
        ?.dispatchEvent(
          new PointerEvent('pointerup', { pointerId: 61, pointerType: 'touch', bubbles: true }),
        );
    });
    expect((await drawingState(page)).eyes).toBe(1);
    // the pen is in use now, as with the other tools: a finger places no eye until the badge is tapped
    await expect(page.getByTestId('pen-only')).toBeVisible();
    await synthStroke(page, 'touch', lineOf(500, 500, 502, 500, 2));
    expect((await drawingState(page)).eyes).toBe(1);
    await page.getByTestId('pen-only').click();
    // and the side of a hand never does
    await synthStroke(page, 'touch', lineOf(500, 700, 502, 700, 2), { width: 120 });
    expect((await drawingState(page)).eyes).toBe(1);
    await synthStroke(page, 'touch', lineOf(500, 500, 502, 500, 2));
    expect((await drawingState(page)).eyes).toBe(2);
  });

  test('pen pressure: flat pens draw by speed, a real ramp is used and remembered', async ({ page }) => {
    await open(page);
    await openStudio(page, 'helper');
    for (const fixed of [0, 0.5, 1]) {
      await synthStroke(page, 'pen', lineOf(100, 200, 500, 200, 14), { pressure: fixed });
      const s = await drawingState(page);
      expect(s.penHasPressure).toBe(false);
      // widths come from speed: every sample has a usable pressure, none is zero
      expect(Math.min(...s.lastPressures)).toBeGreaterThan(0.15);
    }
    // a tremble of 0.01 around 0.5 is still a pen without pressure
    await synthStroke(page, 'pen', lineOf(100, 300, 500, 300, 14), {
      pressure: Array.from({ length: 14 }, (_, i) => 0.5 + (i % 2 ? 0.01 : -0.01)),
    });
    expect((await drawingState(page)).penHasPressure).toBe(false);
    // a real ramp
    const ramp = Array.from({ length: 14 }, (_, i) => 0.1 + (0.8 * i) / 13);
    await synthStroke(page, 'pen', lineOf(100, 400, 500, 400, 14), { pressure: ramp });
    const s = await drawingState(page);
    expect(s.penHasPressure).toBe(true);
    expect(s.lastPressures[2] as number).toBeLessThan(s.lastPressures[11] as number);
    // remembered after a restart
    await page.reload();
    await settle(page);
    await openStudio(page, 'helper');
    expect((await drawingState(page)).penHasPressure).toBe(true);
  });

  test('"surprise me" draws a doodle, never over the player\'s own work', async ({ page }) => {
    await open(page);
    await openStudio(page, 'helper');
    await page.getByTestId('surprise').click();
    await fastForward(page, 2000);
    const first = await drawingState(page);
    expect(first.builtin).toBe(true);
    expect(first.strokes).toBeGreaterThan(5);
    expect(first.eyes).toBe(2);
    // another surprise takes the place of the first
    await page.getByTestId('surprise').click();
    await fastForward(page, 2000);
    expect((await drawingState(page)).builtin).toBe(true);
    // once the player adds a line it is theirs, and the button rests
    await mouseStroke(page, lineOf(100, 900, 300, 950));
    expect((await drawingState(page)).builtin).toBe(false);
    await expect(page.getByTestId('surprise')).toBeDisabled();
  });

  test('a creature shows how it moves when a way of moving is picked', async ({ page }) => {
    await open(page);
    await openStudio(page, 'helper');
    await expect(page.getByTestId('move-roll')).toBeDisabled();
    await page.getByTestId('surprise').click();
    await fastForward(page, 2000);
    for (const move of ['hop', 'waddle', 'float', 'wiggle', 'roll']) {
      await page.getByTestId(`move-${move}`).click();
      await fastForward(page, 6000);
      expect((await drawingState(page)).move).toBe(move);
      await expect(page.getByTestId(`move-${move}`)).toHaveAttribute('aria-pressed', 'true');
    }
  });
});

test.describe('the cover and the free pages', () => {
  test('the pages door leads to a wall of pages that keeps what is drawn', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page);
    await expect(page.getByTestId('cover-line')).toContainText('Stip');
    // the adventure door leads to the map, and the map leads back
    await page.getByTestId('door-adventure').click();
    await expect.poll(() => screenName(page)).toBe('map');
    await page.getByTestId('map-cover').click();
    await expect.poll(() => screenName(page)).toBe('cover');

    await page.getByTestId('door-pages').click();
    await expect(page.getByTestId('pages')).toBeVisible();
    await expect(page.getByTestId('page-0')).toHaveCount(0);
    // a new page that is left empty is not kept
    await page.getByTestId('page-new').click();
    await page.getByTestId('done').click();
    await expect(page.getByTestId('page-0')).toHaveCount(0);
    // one with a drawing is
    await page.getByTestId('page-new').click();
    await mouseStroke(page, lineOf(200, 200, 700, 600));
    await page.getByTestId('done').click();
    await expect(page.getByTestId('page-0')).toBeVisible();
    await page.reload();
    await settle(page);
    await page.getByTestId('door-pages').click();
    await expect(page.getByTestId('page-0')).toBeVisible();
    // tapping it opens it again, with its line
    await page.getByTestId('page-0').click();
    expect((await drawingState(page)).strokes).toBe(1);
    await page.getByTestId('done').click();

    // throwing a page away wants a press-and-hold
    await page.getByTestId('page-delete-0').click();
    await expect(page.getByTestId('page-0')).toBeVisible();
    const box = await page.getByTestId('page-delete-0').boundingBox();
    if (!box) throw new Error('no delete button');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await expect(page.getByTestId('page-0')).toHaveCount(0);
    await page.mouse.up();
    await page.getByTestId('back').click();
    expect(await screenName(page)).toBe('cover');
    expect(errors).toEqual([]);
  });

  test('a drawing can be looked at and left as it was; what was changed is asked about first', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.getByTestId('door-pages').click();
    // a new page that is backed out of is not kept
    await page.getByTestId('page-new').click();
    await page.getByTestId('back').click();
    await expect.poll(() => screenName(page)).toBe('pages');
    await expect(page.getByTestId('page-0')).toHaveCount(0);
    await page.getByTestId('page-new').click();
    await mouseStroke(page, lineOf(200, 200, 700, 600));
    await page.getByTestId('done').click();

    // only looked at: straight back, without a question
    await page.getByTestId('page-0').click();
    await expect.poll(() => screenName(page)).toBe('studio');
    await page.getByTestId('back').click();
    await expect.poll(() => screenName(page)).toBe('pages');

    // drawn on: Stip asks first, and drawing on or the arrow once more puts the question away
    await page.getByTestId('page-0').click();
    await mouseStroke(page, lineOf(200, 700, 700, 700));
    await page.getByTestId('back').click();
    await expect(page.getByTestId('studio-prompt')).toContainText('bewaren');
    await mouseStroke(page, lineOf(200, 800, 700, 800));
    await expect(page.getByTestId('discard')).toHaveCount(0);
    await page.getByTestId('back').click();
    await expect(page.getByTestId('discard')).toBeVisible();
    await page.getByTestId('back').click();
    await expect(page.getByTestId('discard')).toHaveCount(0);
    expect((await drawingState(page)).strokes).toBe(3);
    // the arrow in the very moment a line ends: the question is about that line, and stays
    await synthStroke(page, 'touch', lineOf(200, 900, 700, 900), { lift: false, id: 71 });
    await page.evaluate(() => {
      const up = { pointerId: 71, pointerType: 'touch', bubbles: true };
      document.getElementById('stage')?.dispatchEvent(new PointerEvent('pointerup', up));
      document
        .querySelector('[data-testid="back"]')
        ?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
    });
    await expect(page.getByTestId('discard')).toBeVisible();
    await page.waitForTimeout(300);
    await expect(page.getByTestId('discard')).toBeVisible();
    // not kept: the drawing is what it was, also after a restart
    await page.getByTestId('discard').click();
    await expect.poll(() => screenName(page)).toBe('pages');
    await page.reload();
    await settle(page);
    await page.getByTestId('door-pages').click();
    await page.getByTestId('page-0').click();
    expect(await drawingState(page)).toMatchObject({ strokes: 1, redo: 0 });

    // kept: the question's other answer is the tick
    await mouseStroke(page, lineOf(200, 700, 700, 700));
    await page.getByTestId('back').click();
    await expect(page.getByTestId('discard')).toBeVisible();
    await page.getByTestId('done').click();
    await expect.poll(() => screenName(page)).toBe('pages');
    await page.getByTestId('page-0').click();
    expect((await drawingState(page)).strokes).toBe(2);
    // drawn and undone is not a change
    await mouseStroke(page, lineOf(200, 800, 700, 800));
    await page.getByTestId('undo').click();
    await page.getByTestId('back').click();
    await expect.poll(() => screenName(page)).toBe('pages');

    // a drawing the story asks for has only the tick
    await openStudio(page, 'helper');
    await expect(page.getByTestId('back')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("the player's own hero and helper stand on the cover", async ({ page }) => {
    await open(page);
    await openStudio(page, 'hero', 'hero');
    await mouseStroke(page, lineOf(400, 300, 500, 700));
    await page.getByTestId('done').click();
    expect(await screenName(page)).toBe('cover');
    const hero = await page.evaluate(() => {
      const scene = window.__cs.showing.value?.scene as unknown as {
        hero: { drawing: { id: string; builtin: boolean } };
      };
      return scene.hero.drawing;
    });
    expect(hero).toMatchObject({ id: 'hero', builtin: false });
  });
});

test.describe('in a Safari tab on an iPad', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });

  test('the game first shows how to put it on the Home Screen', async ({ page }) => {
    await page.goto('./');
    await page.waitForFunction(() => window.__cs?.ready === true && window.__cs.showing.value !== null);
    await expect(page.getByTestId('install')).toBeVisible();
    await expect(page.getByTestId('install')).toContainText('beginscherm');
    await page.getByTestId('install-lang-en').click();
    await expect(page.getByTestId('install')).toContainText('Home Screen');
    // looking around starts the game as it starts for everyone: with the language choice
    await page.getByTestId('install-look').click();
    await expect(page.getByTestId('ribbon')).toBeVisible();
    expect(await screenName(page)).toBe('lang');
  });

  test('from the Home Screen icon it starts straight away', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true, configurable: true });
    });
    await page.goto('./');
    await page.waitForFunction(() => window.__cs?.ready === true && window.__cs.showing.value !== null);
    // a new game asks one thing first: which language. A backup can be put back from here too.
    expect(await screenName(page)).toBe('lang');
    await expect(page.getByTestId('first-nl')).toBeVisible();
    await expect(page.getByTestId('first-en')).toBeVisible();
    await expect(page.getByTestId('first-backup')).toBeVisible();
    await expect(page.getByTestId('ribbon')).toHaveCount(0);
  });
});
