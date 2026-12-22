import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import { drawingState, lineOf, mouseStroke, open, openStudio } from './helpers';

/** The share sheet cannot be driven from a test, so the backup takes its other way out: a download. */
async function noShareSheet(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'canShare', { value: () => false, configurable: true });
  });
}

async function pickFile(page: Page, file: { name: string; mimeType: string; buffer: Buffer }): Promise<void> {
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('debug-import').click();
  await (await chooser).setFiles(file);
}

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

    await page.getByTestId('debug-open').click();
    const download = page.waitForEvent('download');
    await page.getByTestId('debug-export').click();
    const file = await download;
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

    // what is not a backup is refused, and says so
    await pickFile(page, {
      name: 'holiday.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"hello":1}'),
    });
    await expect(page.getByTestId('import-problem')).toContainText('not-a-save');

    // "add the drawings": the newer drawing stays, and the older copy from the file is kept as a free page
    await pickFile(page, backup);
    await expect(page.getByTestId('import-preview')).toContainText('1 drawings');
    await page.getByTestId('import-add').click();
    await expect(page.getByTestId('debug-note')).toContainText('Added 0, replaced 0, already here 1');
    const after = await ids(page);
    expect(after.length).toBe(2);
    expect(after[0]).toMatch(/^free-helper-/);
    await openStudio(page, 'helper');
    expect((await drawingState(page)).strokes).toBe(2);
    await page.getByTestId('done').click();
    // adding the same file again changes nothing
    await pickFile(page, backup);
    await page.getByTestId('import-add').click();
    await expect(page.getByTestId('debug-note')).toContainText('already here 1');
    expect(await ids(page)).toEqual(after);

    // "replace everything": the device now holds exactly what the file held
    await pickFile(page, backup);
    await page.getByTestId('import-replace').click();
    await expect(page.getByTestId('debug-note')).toContainText('Everything replaced');
    expect(await ids(page)).toEqual(['helper']);
    await openStudio(page, 'helper');
    expect((await drawingState(page)).strokes).toBe(1);
    await page.getByTestId('done').click();

    // and that can be undone
    await page.getByTestId('debug-undo-import').click();
    await expect(page.getByTestId('debug-note')).toContainText('Import undone');
    expect(await ids(page)).toEqual(after);
    await openStudio(page, 'helper');
    expect((await drawingState(page)).strokes).toBe(2);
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
