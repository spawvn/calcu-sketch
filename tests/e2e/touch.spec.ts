import { expect, type Page, test } from '@playwright/test';
import {
  at,
  drawingState,
  fastForward,
  lineOf,
  mouseStroke,
  open,
  openStudio,
  screenName,
  speedUp,
  typeAnswer,
  untilReady,
  watchErrors,
} from './helpers';

/** A finger coming down on an element, at a place on the screen that need not be where the element is. */
const touchDown = (page: Page, testid: string, x: number, y: number, width = 40) =>
  page.evaluate(
    ([testid, x, y, width]) => {
      const el = document.querySelector(`[data-testid="${testid}"]`);
      if (!el) throw new Error(`no ${testid}`);
      for (const type of ['pointerdown', 'pointerup'])
        el.dispatchEvent(
          new PointerEvent(type, {
            pointerId: 61,
            pointerType: 'touch',
            clientX: x as number,
            clientY: y as number,
            width: width as number,
            height: width as number,
            bubbles: true,
            cancelable: true,
            isPrimary: true,
          }),
        );
    },
    [testid, x, y, width] as const,
  );

test.describe('what a finger does and does not mean', () => {
  test('the second tap of a double tap presses nothing on the screen the first tap opened', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    // A machine taps with no echo; here the rule is the thing being tested. The time is long, so that a slow
    // machine is still inside it.
    await page.evaluate(() => window.__cs.setEchoMs(8000));

    // The first tap opens the wall of drawings. A second touch at the same spot is the echo of the first:
    // whichever button of the new screen it is given to, here the way back, it is dropped.
    const box = await page.getByTestId('door-pages').boundingBox();
    if (!box) throw new Error('no door');
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.getByTestId('door-pages').click();
    await expect.poll(() => screenName(page)).toBe('pages');
    await touchDown(page, 'back', x + 6, y - 4);
    expect(await screenName(page)).toBe('pages');
    // somewhere else on the screen the same button answers at once
    await touchDown(page, 'back', x + 200, y + 200);
    await expect.poll(() => screenName(page)).toBe('cover');

    // After a moment the same spot is an ordinary place to tap again.
    await page.evaluate(() => window.__cs.setEchoMs(300));
    await page.getByTestId('door-pages').click();
    await expect.poll(() => screenName(page)).toBe('pages');
    await page.waitForTimeout(450);
    await touchDown(page, 'back', x, y);
    await expect.poll(() => screenName(page)).toBe('cover');
    expect(errors).toEqual([]);
  });

  test('a line being drawn ends with the finger that draws it, whatever is switched on meanwhile', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    await openStudio(page, 'helper');
    const scene = <T>(fn: string) =>
      page.evaluate(`(() => { const s = window.__cs.showing.value.scene; return ${fn}; })()`) as Promise<T>;

    // The other hand picks the eye tool while a line is under way: the line is finished and kept as a line.
    const from = await at(page, 200, 300);
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(...(await at(page, 500, 340)), { steps: 6 });
    await page.getByTestId('tool-eye').dispatchEvent('pointerdown');
    expect(await scene<string>('s.tool.value')).toBe('eye');
    await page.mouse.move(...(await at(page, 700, 380)), { steps: 4 });
    await page.mouse.up();
    expect(await drawingState(page)).toMatchObject({ strokes: 1, eyes: 0 });
    expect(await scene<boolean>('s.capture.live === null')).toBe(true);
    // and drawing goes on: an eye, then a line with the pencil again
    await mouseStroke(page, [
      [400, 600],
      [400, 600],
    ]);
    await page.getByTestId('tool-pen').click();
    await mouseStroke(page, lineOf(200, 700, 600, 720));
    expect(await drawingState(page)).toMatchObject({ strokes: 2, eyes: 1 });

    // A show begins while a line is under way: the line is let go, and afterwards the page draws as before.
    await page.mouse.move(...(await at(page, 200, 800)));
    await page.mouse.down();
    await page.mouse.move(...(await at(page, 400, 820)), { steps: 4 });
    await page.getByTestId('move-hop').dispatchEvent('pointerdown');
    await page.mouse.move(...(await at(page, 600, 840)), { steps: 4 });
    await page.mouse.up();
    await fastForward(page, 6000);
    await expect.poll(() => scene<boolean>('s.busy.value')).toBe(false);
    expect(await scene<boolean>('s.capture.live === null')).toBe(true);
    expect(await drawingState(page)).toMatchObject({ strokes: 2, eyes: 1 });
    await mouseStroke(page, lineOf(200, 860, 600, 880));
    expect(await drawingState(page)).toMatchObject({ strokes: 3, eyes: 1 });
    expect(errors).toEqual([]);
  });

  test('the side of a hand presses no button once the pencil has been used', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page);
    await openStudio(page, 'helper');
    const tool = () =>
      page.evaluate(() => {
        const s = window.__cs.showing.value?.scene as unknown as { tool: { value: string } } | undefined;
        return s?.tool.value ?? '';
      });
    const marker = await page.getByTestId('tool-marker').boundingBox();
    const eraser = await page.getByTestId('tool-eraser').boundingBox();
    if (!marker || !eraser) throw new Error('no tools');
    // with fingers alone a wide touch is still a touch
    await touchDown(page, 'tool-marker', marker.x + 20, marker.y + 20, 130);
    expect(await tool()).toBe('marker');
    // the pencil comes down once, anywhere
    await page.evaluate(() =>
      document.getElementById('stage')?.dispatchEvent(
        new PointerEvent('pointerdown', {
          pointerId: 9,
          pointerType: 'pen',
          clientX: 5,
          clientY: 5,
          bubbles: true,
        }),
      ),
    );
    await page.evaluate(() =>
      document.getElementById('stage')?.dispatchEvent(
        new PointerEvent('pointerup', {
          pointerId: 9,
          pointerType: 'pen',
          clientX: 5,
          clientY: 5,
          bubbles: true,
        }),
      ),
    );
    await touchDown(page, 'tool-eraser', eraser.x + 20, eraser.y + 20, 130);
    expect(await tool()).toBe('marker');
    // a fingertip still presses it
    await touchDown(page, 'tool-eraser', eraser.x + 20, eraser.y + 20, 44);
    expect(await tool()).toBe('eraser');
    expect(errors).toEqual([]);
  });

  test('the scratch paper goes away when an answer is confirmed, and its scribbles go with the sum', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    await page.evaluate(() => window.__cs.setAnswerMs(2500));
    await page.evaluate(() => window.__cs.go({ name: 'play', page: 'c4p1' }));
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    let st = await untilReady(page);
    for (let n = 0; n < 20 && st.step !== 'cut'; n++) {
      await typeAnswer(page, st.expected as number);
      st = await untilReady(page);
    }
    const paper = page.getByTestId('scratch-paper');
    const ink = () =>
      paper.locator('canvas').evaluate((c: HTMLCanvasElement) => {
        const data = c.getContext('2d')?.getImageData(0, 0, c.width, c.height).data ?? [];
        let n = 0;
        for (let i = 3; i < data.length; i += 4) if ((data[i] as number) > 0) n++;
        return n;
      });
    const scribble = async () => {
      const box = (await paper.boundingBox()) as { x: number; y: number };
      await page.mouse.move(box.x + 100, box.y + 200);
      await page.mouse.down();
      await page.mouse.move(box.x + 260, box.y + 260, { steps: 5 });
      await page.mouse.up();
    };
    const key = (k: string) => page.locator(`[data-testid="numpad"] [data-key="${k}"]`);

    await page.getByTestId('scratch').click();
    await expect(paper).toBeVisible();
    await scribble();
    const written = await ink();
    expect(written).toBeGreaterThan(200);

    // The answer is typed on the keys beside the paper. Confirming it puts the paper away: what the answer
    // does on the page is there to be seen.
    const sum = st.sum;
    for (const d of String(st.expected)) await key(d).dispatchEvent('pointerdown');
    await key('ok').dispatchEvent('pointerdown');
    await expect(paper).toHaveCount(0);
    st = await untilReady(page);

    // Same sum, next step: the scribbles are still on its paper.
    await page.getByTestId('scratch').click();
    await expect.poll(ink).toBe(written);
    await page.getByTestId('scratch-close').click();

    // The sum is finished and another comes: its paper is clean. So is the paper of the next division.
    for (let n = 0; n < 40 && !st.done; n++) {
      const tools = await page.evaluate(() => {
        const s = window.__cs.showing.value?.scene as unknown as
          | { card: { value: { tools: string[] } | null } }
          | undefined;
        return s?.card.value?.tools ?? [];
      });
      if (st.sum !== sum && tools.includes('scratch') && st.step === 'cut') break;
      await typeAnswer(page, st.expected as number);
      st = await untilReady(page);
    }
    expect(st.done).toBe(false);
    await page.getByTestId('scratch').click();
    await expect(paper).toBeVisible();
    expect(await ink()).toBe(0);
    expect(errors).toEqual([]);
  });
});
