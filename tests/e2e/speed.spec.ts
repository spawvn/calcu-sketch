import { expect, test } from '@playwright/test';
import { open } from './helpers';

// Without these a headless Chromium draws the canvas in software, which measures the test machine's
// processor and nothing about the game.
test.use({ launchOptions: { args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] } });

test.describe('the speed test with the graphics card on', () => {
  // Chromium can slow its own processor down; the mark is set for that (docs/PLAN.md §6.5). A shared CI
  // machine says little about frame times, so there the numbers are not judged. Both are decided here, before
  // a browser is started: WebKit on the CI machine does not start at all with Chromium's switches.
  test.skip(({ browserName }) => browserName !== 'chromium', 'slowing the processor down is a Chromium tool');
  test.skip(() => !!process.env.CI, 'frame times on a shared machine are not a measure');

  test('meets its pass mark with the processor slowed four times', async ({ page }) => {
    test.setTimeout(60_000);
    await open(page, './?debug');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.evaluate(() => window.__cs.go({ name: 'speed' }));
    const result = () =>
      page.evaluate(() => {
        const s = window.__cs.showing.value?.scene as unknown as
          | {
              result: {
                value: { frames: number; median: number; p95: number; late: number; fps: number } | null;
              };
            }
          | undefined;
        return s?.result.value ?? null;
      });
    await expect.poll(result, { timeout: 30_000 }).not.toBeNull();
    const r = await result();
    console.log(`speed test at 4x slowdown: ${JSON.stringify(r)}`);
    expect(r?.frames).toBeGreaterThan(300);
    expect(r?.p95).toBeLessThanOrEqual(8);
    expect(r?.late).toBeLessThan(0.02);
  });
});
