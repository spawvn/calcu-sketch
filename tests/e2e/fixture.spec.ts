import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { open, playPage, playState, screenName, speedUp, watchErrors } from './helpers';

const FIXTURE = new URL('../fixtures/save-schema-1-release.json', import.meta.url);

test.describe('a save from the release', () => {
  test('comes in as a backup, survives a cold start, and its open page plays out', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page, './?debug');
    await page.evaluate(() => window.__cs.go({ name: 'parent' }));
    await expect(page.getByTestId('parent')).toBeVisible();

    // the way a grown-up would bring it back: pick the file, read what is inside, replace everything
    const chooser = page.waitForEvent('filechooser');
    await page.getByTestId('backup-import').click();
    await (await chooser).setFiles({
      name: 'calcu-sketch-backup-2026-12-23.json',
      mimeType: 'application/json',
      buffer: readFileSync(FIXTURE),
    });
    await expect(page.getByTestId('import-preview')).toContainText('240');
    await page.getByTestId('import-replace').click();
    await expect(page.getByTestId('parent-note')).toContainText('vervangen');

    // the overview reads the scripted learner's game
    await expect(page.locator('[data-skill=tables]')).toHaveAttribute('data-status', 'learning');
    await expect(page.locator('[data-skill=smallSplits]')).not.toHaveAttribute('data-status', 'notStarted');
    await expect(page.getByTestId('tricky').locator('li').first()).toBeVisible();

    // a cold start reads it the way the game reads its own data
    await page.reload();
    await expect.poll(() => page.evaluate(() => window.__cs?.ready === true)).toBe(true);
    expect(await page.evaluate(() => window.__cs.game.story.value.next)).toBe('c4p2');
    expect(await page.evaluate(() => window.__cs.settings.value.tricks)).toBe(4);
    expect(await page.evaluate(() => window.__cs.game.session.value !== null)).toBe(true);

    // the map offers the page that was left open; it starts again where it stopped: in the middle of a hint
    await page.evaluate(() => window.__cs.go({ name: 'map' }));
    await expect(page.getByTestId('map-next')).toHaveAttribute('data-page', 'c4p2');
    await page.getByTestId('map-next').click();
    await expect.poll(() => screenName(page)).toBe('play');
    await speedUp(page);
    const first = await playState(page);
    expect(first.done).toBeFalsy();
    await playPage(page);
    await page.getByTestId('play-next').click();
    await expect.poll(() => page.evaluate(() => window.__cs.game.story.value.next)).toBe('c4p3');

    // the creatures the save brought with it are in the club
    await page.evaluate(() => window.__cs.go({ name: 'club' }));
    await expect.poll(() => screenName(page)).toBe('club');
    const members = await page.evaluate(() => {
      const s = window.__cs.showing.value?.scene as unknown as { members: unknown[] } | undefined;
      return s?.members.length ?? 0;
    });
    expect(members).toBeGreaterThan(5);
    expect(errors).toEqual([]);
  });
});
