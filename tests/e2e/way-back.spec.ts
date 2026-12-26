import { expect, type Page, test } from '@playwright/test';
import { placesOf } from '../../src/content/journeys';
import { RELEASED } from '../../src/content/release';
import { open, playPage, screenName, speedUp, typeAnswer, untilReady, watchErrors } from './helpers';

/** The side of the arrow back and how far it sits from the corner of the page (src/ui/BackButton.tsx). */
const SIZE = 56;
const INSET = 8;

/** Every screen that has a way back: how a test gets there, the arrow's id, and where the arrow leads. */
const SCREENS: {
  name: string;
  go: (page: Page) => Promise<void>;
  arrow: string;
  leads: string;
}[] = [
  { name: 'the map', go: (p) => show(p, { name: 'map' }), arrow: 'map-cover', leads: 'cover' },
  { name: 'my drawings', go: (p) => show(p, { name: 'pages' }), arrow: 'back', leads: 'cover' },
  { name: 'the back pages', go: (p) => show(p, { name: 'back' }), arrow: 'back', leads: 'cover' },
  { name: 'the Creature Club', go: (p) => show(p, { name: 'club' }), arrow: 'back', leads: 'back' },
  { name: 'the Monster Workshop', go: (p) => show(p, { name: 'workshop' }), arrow: 'back', leads: 'back' },
  { name: "Stip's homework", go: (p) => show(p, { name: 'homework' }), arrow: 'back', leads: 'back' },
  { name: 'the journey', go: (p) => show(p, { name: 'journey' }), arrow: 'back', leads: 'cover' },
  {
    name: 'the choice of group',
    go: (p) => show(p, { name: 'group', back: 'journey' }),
    arrow: 'back',
    leads: 'journey',
  },
  { name: 'a place of the journey', go: place, arrow: 'back', leads: 'journey' },
  { name: 'the page for grown-ups', go: (p) => show(p, { name: 'parent' }), arrow: 'back', leads: 'cover' },
  {
    name: 'a drawing of the player',
    go: (p) =>
      show(p, {
        name: 'studio',
        id: 'free-look',
        kind: 'free',
        prompt: 'studio.free',
        back: { name: 'pages' },
      }),
    arrow: 'back',
    leads: 'pages',
  },
  {
    name: 'the speed test',
    go: (p) => show(p, { name: 'speed', ms: 600000 }),
    arrow: 'back',
    leads: 'parent',
  },
  {
    name: 'a page of sums',
    go: (p) => show(p, { name: 'play', page: 'c1p1' }),
    arrow: 'play-leave',
    leads: 'map',
  },
];

async function show(page: Page, screen: Record<string, unknown>): Promise<void> {
  await page.evaluate((s) => window.__cs.go(s), screen);
  await expect.poll(() => screenName(page)).toBe(screen.name as string);
}

/** The first place of the journey, opened the way a player opens it. */
async function place(page: Page): Promise<void> {
  await show(page, { name: 'journey' });
  await page.locator('[data-testid^="place-"]:not([data-testid$="-sub"])').first().click();
  await expect.poll(() => screenName(page)).toBe('place');
}

/** Where the arrow stands, measured from the corner of the page, and what it lies on top of. */
function measure(page: Page, arrow: string) {
  return page.evaluate((id) => {
    const l = window.__cs.stage.layout;
    const el = document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
    if (!el) return null;
    const b = el.getBoundingClientRect();
    const hit: string[] = [];
    // whatever a finger could mean instead of the arrow, and the words that say where the player is
    const others = document.querySelectorAll('button, h1, [role="img"], input, a');
    for (const o of Array.from(others)) {
      if (o === el || o.contains(el) || el.contains(o)) continue;
      // of a heading its words count, not the row it stands in
      let r = o.getBoundingClientRect();
      if (o.tagName === 'H1') {
        const words = document.createRange();
        words.selectNodeContents(o);
        r = words.getBoundingClientRect();
      }
      if (r.width === 0 || r.height === 0) continue;
      const apart = b.right <= r.left || r.right <= b.left || b.bottom <= r.top || r.bottom <= b.top;
      if (!apart)
        hit.push(o.getAttribute('data-testid') ?? o.getAttribute('aria-label') ?? o.tagName.toLowerCase());
    }
    // a part of the page that scrolls would carry anything at all under the arrow: it has to begin clear of it
    for (const o of Array.from(document.querySelectorAll('.scroll'))) {
      const r = o.getBoundingClientRect();
      const apart = b.right <= r.left || r.right <= b.left || b.bottom <= r.top || r.bottom <= b.top;
      if (!apart) hit.push(`what scrolls: ${o.getAttribute('data-testid') ?? o.className}`);
    }
    const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    return {
      dx: b.left - l.page.x,
      dy: b.top - l.page.y,
      w: b.width,
      h: b.height,
      hit,
      onTop: !!top && (top === el || el.contains(top)),
      count: document.querySelectorAll(
        '[data-testid="back"], [data-testid="map-cover"], [data-testid="play-leave"]',
      ).length,
    };
  }, arrow);
}

test.describe('the way back', () => {
  test('is one arrow in the same corner of the page on every screen, lying and standing', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await open(page);
    for (const size of [
      { width: 1180, height: 820 },
      { width: 820, height: 1180 },
      { width: 1024, height: 768 },
      { width: 768, height: 1024 },
      // half the screen, beside another app: the page is narrow and its headings have the least room
      { width: 590, height: 820 },
    ]) {
      await page.setViewportSize(size);
      await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(size.width);
      for (const s of SCREENS) {
        const where = `${s.name} at ${size.width} x ${size.height}`;
        await s.go(page);
        await expect(page.getByTestId(s.arrow), where).toBeVisible();
        const m = await measure(page, s.arrow);
        expect(m, where).not.toBeNull();
        if (!m) continue;
        // one way back, not two
        expect(m.count, where).toBe(1);
        // the same place and the same size everywhere, and big enough for a finger
        expect(Math.abs(m.dx - INSET), `${where}: from the left of the page`).toBeLessThanOrEqual(1);
        expect(Math.abs(m.dy - INSET), `${where}: from the top of the page`).toBeLessThanOrEqual(1);
        expect(Math.abs(m.w - SIZE), where).toBeLessThanOrEqual(1);
        expect(Math.abs(m.h - SIZE), where).toBeLessThanOrEqual(1);
        // nothing else wants the same spot, and nothing lies over it
        expect(m.hit, where).toEqual([]);
        expect(m.onTop, where).toBe(true);
      }
      // the page for grown-ups jumps to its parts: the heading that is jumped to is not under the arrow either
      await show(page, { name: 'parent' });
      for (const part of ['p-settings', 'p-backup']) {
        await page
          .locator('.pjump button')
          .nth(part === 'p-settings' ? -4 : -3)
          .click();
        const at = await page.evaluate((part) => {
          const head = (document.getElementById(part) as HTMLElement).getBoundingClientRect();
          const arrow = (
            document.querySelector('[data-testid="back"]') as HTMLElement
          ).getBoundingClientRect();
          const box = (
            document.querySelector('[data-testid="parent"]') as HTMLElement
          ).getBoundingClientRect();
          return {
            head: head.top,
            headEnd: head.bottom,
            arrowEnd: arrow.bottom,
            boxTop: box.top,
            boxEnd: box.bottom,
          };
        }, part);
        const where = `${part} at ${size.width} x ${size.height}`;
        expect(at.head, where).toBeGreaterThanOrEqual(at.arrowEnd);
        expect(at.head, where).toBeGreaterThanOrEqual(at.boxTop - 1);
        expect(at.headEnd, where).toBeLessThanOrEqual(at.boxEnd);
      }
    }
    expect(errors).toEqual([]);
  });

  test('goes one step back from every screen', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page);
    for (const s of SCREENS) {
      await s.go(page);
      await page.getByTestId(s.arrow).click();
      await expect.poll(() => screenName(page), s.name).toBe(s.leads);
    }
    // the cover is where it all starts: it has no way back
    await show(page, { name: 'cover' });
    await expect(page.getByTestId('back')).toHaveCount(0);
    await expect(page.getByTestId('map-cover')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('going back loses nothing, and beginning another page while one is half painted is asked first', async ({
    page,
  }) => {
    test.skip(RELEASED.lines.length === 0, 'no line is released yet');
    const errors = watchErrors(page);
    const inHand = () =>
      page.evaluate(() => {
        const s = window.__cs.game.session.value as { page: { id: string }; answers: number } | null;
        return s ? { page: s.page.id, answers: s.answers } : null;
      });
    await open(page);
    await page.getByTestId('door-journey').click();
    await page.getByTestId('group-8').click();
    const place = placesOf(8).find((p) => RELEASED.lines.includes(p.line));
    if (!place) throw new Error('group 8 has no released line');
    const [first, second] = place.pages;
    if (!first || !second) throw new Error('a place has at least two pages');
    await page.getByTestId(`place-${place.line}`).click();

    // the first page is painted, which opens the second
    await page.getByTestId('place-next').click();
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    await playPage(page);
    await speedUp(page, 1);
    await page.getByTestId('play-next').click();
    await expect(page.getByTestId(`page-${second.id}`)).toBeEnabled();

    // one answer on the second page, and back with the arrow: the page waits where it was left
    await page.getByTestId(`page-${second.id}`).click();
    await expect.poll(() => screenName(page)).toBe('play');
    const st = await untilReady(page);
    await typeAnswer(page, st.expected as number);
    await expect.poll(async () => (await inHand())?.answers).toBe(1);
    await page.getByTestId('play-leave').click();
    await expect.poll(() => screenName(page)).toBe('place');
    await expect(page.getByTestId('place-next')).toContainText('Verder met bladzijde 2');

    // another page is asked for: nothing happens yet, Stip says what it would cost and names the page
    await page.getByTestId(`page-${first.id}`).click();
    expect(await screenName(page)).toBe('place');
    await expect(page.getByTestId('place-line')).toContainText(/"[^"]{3,}" is nog maar half geverfd/);
    await expect(page.getByTestId('place-line')).toContainText('weer bij het begin');
    await expect(page.getByTestId('place-next')).toHaveCount(0);
    await expect(page.getByTestId('place-sure-begin')).toBeVisible();

    // "finish that one first" carries on with the page that was left, its answer still there
    await page.getByTestId('place-sure-carry').click();
    await expect.poll(() => screenName(page)).toBe('play');
    expect(await inHand()).toEqual({ page: second.id, answers: 1 });
    await page.getByTestId('play-leave').click();
    await expect.poll(() => screenName(page)).toBe('place');
    // the question is not kept from the last time
    await expect(page.getByTestId('place-sure-begin')).toHaveCount(0);

    // "begin this one anyway" begins the page that was asked for
    await page.getByTestId(`page-${first.id}`).click();
    await page.getByTestId('place-sure-begin').click();
    await expect.poll(() => screenName(page)).toBe('play');
    expect(await inHand()).toEqual({ page: first.id, answers: 0 });

    // a page that was only looked at has nothing to lose: another one begins without a question
    await page.getByTestId('play-leave').click();
    await expect.poll(() => screenName(page)).toBe('place');
    await page.getByTestId(`page-${second.id}`).click();
    await expect.poll(() => screenName(page)).toBe('play');
    expect((await inHand())?.page).toBe(second.id);

    // the group can be changed with a page half painted: the question names that page there too
    const other = placesOf(7).find((p) => RELEASED.lines.includes(p.line));
    if (other) {
      const again = await untilReady(page);
      await typeAnswer(page, again.expected as number);
      await expect.poll(async () => (await inHand())?.answers).toBe(1);
      await page.getByTestId('play-leave').click();
      await page.evaluate(() => window.__cs.go({ name: 'group', back: 'journey' }));
      await page.getByTestId('group-7').click();
      await page.getByTestId(`place-${other.line}`).click();
      await page.getByTestId('place-next').click();
      expect(await screenName(page)).toBe('place');
      // the page is not one of this place: Stip also says where it is
      await expect(page.getByTestId('place-line')).toContainText(
        /"[^"]{3,}" van .{3,}, groep 8 is nog maar half geverfd/,
      );
      await page.getByTestId('place-sure-carry').click();
      await expect.poll(() => screenName(page)).toBe('play');
      expect(await inHand()).toEqual({ page: second.id, answers: 1 });
      // left again, the player is back at the place they came from, in the group they chose
      await page.getByTestId('play-leave').click();
      await expect.poll(() => screenName(page)).toBe('place');
      await expect(page.getByTestId('place')).toHaveAttribute('data-place', other.id);
      // and painted to the end it turns to that place as well, with its stars kept where they belong
      await page.getByTestId('place-next').click();
      await page.getByTestId('place-sure-carry').click();
      await expect.poll(() => screenName(page)).toBe('play');
      await speedUp(page);
      await playPage(page);
      await speedUp(page, 1);
      await page.getByTestId('play-next').click();
      await expect.poll(() => screenName(page)).toBe('place');
      await expect(page.getByTestId('place')).toHaveAttribute('data-place', other.id);
      expect(await page.evaluate((id) => id in window.__cs.game.journey.value.done, second.id)).toBe(true);
      // nothing is half painted now: the next page of this place begins without a question
      await page.getByTestId('place-next').click();
      await expect.poll(() => screenName(page)).toBe('play');
    }
    expect(errors).toEqual([]);
  });
});
