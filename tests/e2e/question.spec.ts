import { expect, test } from '@playwright/test';
import { open, screenName, speedUp, typeAnswer, untilReady } from './helpers';

test('the bubble never goes on asking for the sum before', async ({ page }) => {
  await open(page, './', { lang: 'en' });
  // these pages of the Canals mix sums with a picture and sums without one
  let plain = 0;
  for (const id of ['c2p2', 'c2p3', 'c2p4']) {
    await page.evaluate((id) => window.__cs.go({ name: 'play', page: id }), id);
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    let last = { sum: '', said: '' };
    for (let n = 0; n < 60; n++) {
      const st = await untilReady(page);
      if (st.done) break;
      const said = (await page.getByTestId('caption').textContent()) ?? '';
      if (last.sum && st.sum !== last.sum && /\d/.test(last.said))
        expect(said, `beside ${st.sum}, after ${last.sum}`).not.toBe(last.said);
      if (!/\d/.test(said)) plain++;
      last = { sum: st.sum, said };
      await typeAnswer(page, st.expected as number);
    }
  }
  expect(plain).toBeGreaterThan(0);
});
