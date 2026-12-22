import { expect, type Page, test } from '@playwright/test';

/** Collects page errors so a test can assert there were none. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

test.describe('shell', () => {
  test('shows the page and a working numpad at the target iPad size', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('./');
    const numpad = page.getByTestId('numpad');
    await expect(numpad).toBeVisible();
    await expect(numpad.locator('button')).toHaveCount(12);

    // the canvas fills the window
    const size = await page.evaluate(() => {
      const c = document.getElementById('stage') as HTMLCanvasElement;
      return { cw: c.clientWidth, ch: c.clientHeight, w: innerWidth, h: innerHeight };
    });
    expect(size.cw).toBe(size.w);
    expect(size.ch).toBe(size.h);

    // every key is at least 64 points in both directions
    for (const key of await numpad.locator('button').all()) {
      const box = await key.boundingBox();
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(64);
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(64);
    }

    await numpad.locator('[data-key="4"]').click();
    await numpad.locator('[data-key="2"]').click();
    await expect(page.getByTestId('answer')).toHaveText('42');
    await numpad.locator('[data-key="del"]').click();
    await expect(page.getByTestId('answer')).toHaveText('4');
    await numpad.locator('[data-key="ok"]').click();
    await expect(page.getByTestId('answer')).toHaveText('');
    expect(errors).toEqual([]);
  });

  test('puts the numpad under the page in portrait', async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    await page.goto('./');
    const layout = await page.evaluate(
      () =>
        (
          window as unknown as {
            __cs: {
              stage: {
                layout: {
                  orientation: string;
                  page: { y: number; h: number };
                  numpad: { y: number };
                  keyW: number;
                  keyH: number;
                };
              };
            };
          }
        ).__cs.stage.layout,
    );
    expect(layout.orientation).toBe('portrait');
    expect(layout.numpad.y).toBeGreaterThan(layout.page.y + layout.page.h);
    expect(layout.keyW).toBeGreaterThanOrEqual(64);
    expect(layout.keyH).toBeGreaterThanOrEqual(64);
  });

  test('follows the window when it turns', async ({ page }) => {
    await page.goto('./');
    await page.setViewportSize({ width: 820, height: 1180 });
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as unknown as { __cs: { stage: { layout: { orientation: string } } } }).__cs.stage.layout
              .orientation,
        ),
      )
      .toBe('portrait');
    await page.setViewportSize({ width: 1180, height: 820 });
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as unknown as { __cs: { stage: { layout: { orientation: string } } } }).__cs.stage.layout
              .orientation,
        ),
      )
      .toBe('landscape');
  });

  test('has a device report behind ?debug', async ({ page }) => {
    await page.goto('./?debug');
    await page.getByTestId('debug-open').click();
    const report = page.getByTestId('device-report');
    await expect(report).toContainText('Calcu-Sketch');
    await expect(report).toContainText('1180 × 820');
    await expect(report).toContainText('Voices');
  });

  test('is installable: manifest and icons are served under the sub-path', async ({ page, request }) => {
    await page.goto('./');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href).toBeTruthy();
    const res = await request.get(new URL(href as string, page.url()).toString());
    expect(res.ok()).toBe(true);
    const manifest = await res.json();
    expect(manifest.scope).toBe('/calcu-sketch/');
    expect(manifest.start_url).toBe('/calcu-sketch/');
    expect(manifest.display).toBe('standalone');
    for (const icon of manifest.icons) {
      const r = await request.get(new URL(icon.src, new URL(href as string, page.url())).toString());
      expect(r.ok(), icon.src).toBe(true);
    }
    const robots = await page.locator('meta[name="robots"]').getAttribute('content');
    expect(robots).toContain('noindex');
  });

  test('starts with the network off once it has been opened', async ({ page, context, browserName }) => {
    await page.goto('./');
    const hasSw = await page.evaluate(() => 'serviceWorker' in navigator);
    test.skip(!hasSw, `${browserName} in this test runner has no service workers`);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    // give the offline copy a moment to finish storing every file
    await page.waitForFunction(async () => (await caches.keys()).length > 0);
    await page.waitForTimeout(500);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByTestId('numpad')).toBeVisible();
    await page.locator('[data-key="7"]').click();
    await expect(page.getByTestId('answer')).toHaveText('7');
    await context.setOffline(false);
  });
});
