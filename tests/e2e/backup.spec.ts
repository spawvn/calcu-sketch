import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import { drawingState, lineOf, mouseStroke, open, openStudio, screenName, settle } from './helpers';

/** The share sheet cannot be driven from a test, so the backup takes its other way out: a download. */
async function noShareSheet(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'canShare', { value: () => false, configurable: true });
  });
}

async function pickFile(page: Page, file: { name: string; mimeType: string; buffer: Buffer }): Promise<void> {
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('backup-import').click();
  await (await chooser).setFiles(file);
}

const toParent = async (page: Page): Promise<void> => {
  await page.evaluate(() => window.__cs.go({ name: 'parent' }));
  await expect(page.getByTestId('parent')).toBeVisible();
};

const ids = (page: Page): Promise<string[]> =>
  page.evaluate(async () => {
    const store = (window.__cs as unknown as { store: { listDrawings(): Promise<{ id: string }[]> } }).store;
    return (await store.listDrawings()).map((d) => d.id).sort();
  });

test.describe('backups', () => {
  test('a backup goes out as one file and comes back in two ways, with nothing lost', async ({ page }) => {
    await noShareSheet(page);
    await open(page, './?debug');
    await openStudio(page, 'helper');
    await mouseStroke(page, lineOf(200, 200, 600, 300));
    await page.getByTestId('done').click();

    await toParent(page);
    await expect(page.getByTestId('last-backup')).toContainText('nog geen');
    await page.getByTestId('lang-en').click();
    await expect(page.getByTestId('last-backup')).toContainText('none yet');
    const download = page.waitForEvent('download');
    await page.getByTestId('backup-export').click();
    const file = await download;
    await expect(page.getByTestId('parent-note')).toContainText('Backup saved');
    await expect(page.getByTestId('last-backup')).not.toContainText('none yet');
    expect(file.suggestedFilename()).toMatch(/^calcu-sketch-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const text = readFileSync(await file.path(), 'utf8');
    const save = JSON.parse(text);
    expect(save).toMatchObject({ format: 'calcu-sketch-save', schema: 1 });
    expect(save.drawings.map((d: { id: string }) => d.id)).toEqual(['helper']);
    const backup = { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) };

    // the drawing moves on after the backup was made
    await openStudio(page, 'helper');
    await mouseStroke(page, lineOf(200, 500, 600, 600));
    await page.getByTestId('done').click();
    await toParent(page);

    // what is not a backup is refused, and says so
    await pickFile(page, {
      name: 'holiday.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"hello":1}'),
    });
    await expect(page.getByTestId('import-problem')).toContainText('not a Calcu-Sketch backup');

    // "add the drawings": the newer drawing stays, and the older copy from the file is kept as a free page
    await pickFile(page, backup);
    await expect(page.getByTestId('import-preview')).toContainText('Drawings: 1.');
    await page.getByTestId('import-add').click();
    await expect(page.getByTestId('parent-note')).toContainText(
      'Added: 0. Replaced by a newer copy: 0. Already here: 1.',
    );
    const after = await ids(page);
    expect(after.length).toBe(2);
    expect(after[0]).toMatch(/^free-helper-/);
    await openStudio(page, 'helper');
    expect((await drawingState(page)).strokes).toBe(2);
    await page.getByTestId('done').click();
    await toParent(page);
    // adding the same file again changes nothing
    await pickFile(page, backup);
    await page.getByTestId('import-add').click();
    await expect(page.getByTestId('parent-note')).toContainText('Already here: 1');
    expect(await ids(page)).toEqual(after);

    // "replace everything": the device now holds exactly what the file held
    await pickFile(page, backup);
    await page.getByTestId('import-replace').click();
    await expect(page.getByTestId('parent-note')).toContainText('Everything was replaced');
    expect(await ids(page)).toEqual(['helper']);
    await openStudio(page, 'helper');
    expect((await drawingState(page)).strokes).toBe(1);
    await page.getByTestId('done').click();

    // and that can be undone
    await toParent(page);
    await page.getByTestId('backup-undo').click();
    // first the date and what comes back, then the choice
    await expect(page.getByTestId('kept-ask')).toContainText('drawings: 2,');
    await page.getByTestId('undo-yes').click();
    await expect(page.getByTestId('parent-note')).toContainText('as it was before the restore');
    expect(await ids(page)).toEqual(after);
    await openStudio(page, 'helper');
    expect((await drawingState(page)).strokes).toBe(2);
    await page.getByTestId('done').click();

    // the undo can itself be undone: the import comes back, and then goes again
    await toParent(page);
    await page.getByTestId('backup-undo').click();
    await page.getByTestId('undo-yes').click();
    await expect(page.getByTestId('parent-note')).toContainText('as it was before the restore');
    expect(await ids(page)).toEqual(['helper']);
    await page.getByTestId('backup-undo').click();
    await page.getByTestId('undo-yes').click();
    await expect.poll(() => ids(page)).toEqual(after);
  });

  test('the grown-ups page is behind a three-second press, and says what this device can do', async ({
    page,
  }) => {
    await open(page);
    const door = page.getByTestId('parent-door');
    await door.click();
    await page.waitForTimeout(300);
    expect(await screenName(page)).toBe('cover');
    await door.hover();
    await page.mouse.down();
    await page.waitForTimeout(1500);
    expect(await screenName(page)).toBe('cover');
    await expect(page.getByTestId('parent')).toBeVisible({ timeout: 4000 });
    await page.mouse.up();
    await expect(page.getByTestId('about-version')).toContainText(/\d{4}-\d{2}-\d{2}/);
    await expect(page.getByTestId('about-kept')).toBeVisible();
    await expect(page.getByTestId('about-report')).toContainText('Calcu-Sketch');
    // the language can be changed here, and is remembered
    await page.getByTestId('lang-en').click();
    // the title stands in the head row, beside the arrow back
    await expect(page.getByTestId('page-title')).toHaveText('For grown-ups');
    await page.reload();
    await settle(page);
    await expect(page.getByTestId('cover-line')).toContainText('Dot');
    await page.evaluate(() => window.__cs.go({ name: 'parent' }));
    await page.getByTestId('lang-nl').click();
    await expect(page.getByTestId('page-title')).toHaveText('Voor volwassenen');
    await page.getByTestId('back').click();
    expect(await screenName(page)).toBe('cover');
  });

  test('the build says which commit it is', async ({ page, request }) => {
    await open(page);
    const res = await request.get(new URL('version.json', page.url()).toString());
    expect(res.ok()).toBe(true);
    const v = await res.json();
    expect(v.version).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2} UTC/);
    expect(typeof v.commit).toBe('string');
    expect(Number.isNaN(Date.parse(v.built))).toBe(false);
  });
});
