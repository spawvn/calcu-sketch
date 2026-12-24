/**
 * The picture tour of the journeys: pages of every place of every group, played by a script and photographed
 * with a sum on the page, at the iPad's size. It is not a test of anything: it makes the pictures that are
 * looked at by eye before a line is released. Run it with
 * `TOUR=<folder> npx playwright test tests/e2e/journey-tour.spec.ts --project=chromium`.
 * `TOUR_PAGES=all` photographs every page; without it the first, the middle and the last page of each place.
 * `TOUR_GROUP=7` keeps it to one group, `TOUR_LINE=fractions` to one line.
 */
import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { placesOf } from '../../src/content/journeys';
import { GROUPS } from '../../src/core/journey';
import { open, screenName, speedUp, typeAnswer, untilReady } from './helpers';

const OUT = process.env.TOUR ?? '';
const ALL = process.env.TOUR_PAGES === 'all';
const ONLY_GROUP = process.env.TOUR_GROUP ? Number(process.env.TOUR_GROUP) : null;
const ONLY_LINE = process.env.TOUR_LINE ?? null;
/** How many sums of a page are photographed. */
const SHOTS = Number(process.env.TOUR_SHOTS ?? 3);

test.describe('the picture tour of the journeys', () => {
  test.skip(!OUT, 'set TOUR=<folder> to make the pictures');
  test.describe.configure({ mode: 'parallel' });

  for (const group of GROUPS) {
    if (ONLY_GROUP && ONLY_GROUP !== group) continue;
    for (const place of placesOf(group)) {
      if (ONLY_LINE && ONLY_LINE !== place.line) continue;
      test(`group ${group}, ${place.line}`, async ({ page }) => {
        test.setTimeout(600_000);
        const dir = `${OUT}/g${group}-${place.line}`;
        mkdirSync(dir, { recursive: true });
        await page.setViewportSize({ width: 1180, height: 820 });
        await open(page, './?debug');
        const n = place.pages.length;
        const picked = ALL
          ? place.pages
          : [place.pages[0], place.pages[Math.floor(n / 2)], place.pages[n - 1]];
        for (const def of picked) {
          if (!def) continue;
          await page.evaluate((id) => window.__cs.go({ name: 'play', page: id }), def.id);
          await expect.poll(() => screenName(page)).toBe('play');
          const no = String(place.pages.indexOf(def) + 1).padStart(2, '0');
          let shots = 0;
          let last = '';
          for (let i = 0; i < 400; i++) {
            await speedUp(page);
            const st = await untilReady(page);
            if (st.done) break;
            // one picture of each new sum, at its first step, at the speed a player sees it
            const sum = await page.getByTestId('sum').getAttribute('data-sum');
            const first = await page.evaluate(() => {
              const s = window.__cs.showing.value?.scene as unknown as {
                card: { value: { skill?: { at: number } } | null };
              };
              return (s.card.value?.skill?.at ?? 0) === 0;
            });
            if (shots < SHOTS && first && sum !== last) {
              await speedUp(page, 1);
              await page.waitForTimeout(700);
              await page.screenshot({ path: `${dir}/${no}-${shots + 1}.png` });
              shots++;
              last = sum ?? '';
            }
            await typeAnswer(page, st.expected as number);
          }
          await speedUp(page, 1);
          await page.waitForTimeout(400);
          await page.screenshot({ path: `${dir}/${no}-end.png` });
        }
        await page.evaluate(() => window.__cs.go({ name: 'journey' }));
      });
    }
  }
});
