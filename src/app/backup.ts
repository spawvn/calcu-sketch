/** Backups: one file out through the share sheet, one file in through the file picker, nothing lost on the way. */
import {
  type AddResult,
  readSave,
  type SaveFile,
  type SaveProblem,
  type SaveSummary,
  summarize,
} from '../core/savefile';
import { pickTextFile, type ShareResult, shareFile, stamp } from '../platform/share';
import { reloadGame } from './game';
import { refreshScreen } from './nav';
import { getStore, reloadDrawings } from './services';

export type ImportPreview =
  { ok: true; save: SaveFile; summary: SaveSummary } | { ok: false; problem: SaveProblem };

export type ImportResult = { how: 'add'; result: AddResult } | { how: 'replace' } | { how: 'none' };

/** Writes everything into one file and hands it to the share sheet (or a download, where there is none). */
export async function exportBackup(): Promise<ShareResult | 'no-storage'> {
  const store = getStore();
  if (!store) return 'no-storage';
  const save = await store.exportSave();
  const file = new File([JSON.stringify(save)], `calcu-sketch-backup-${stamp()}.json`, {
    type: 'application/json',
  });
  const res = await shareFile(file);
  if (res !== 'cancelled') await store.setMeta('lastBackup', Date.now());
  return res;
}

/** Lets a file be picked and says what is in it. Nothing is changed yet. */
export async function previewBackup(): Promise<ImportPreview | null> {
  const text = await pickTextFile();
  if (text === null) return null;
  const res = readSave(text);
  return res.ok ? { ok: true, save: res.save, summary: summarize(res.save) } : res;
}

export async function importBackup(save: SaveFile, how: 'add' | 'replace'): Promise<ImportResult> {
  const store = getStore();
  if (!store || store.tooNew) return { how: 'none' };
  let out: ImportResult;
  if (how === 'add') out = { how, result: await store.addDrawings(save) };
  else {
    const snapshot = await store.replaceAll(save);
    await store.setMeta('lastImportSnapshot', snapshot);
    out = { how };
  }
  await reloadDrawings();
  await reloadGame();
  refreshScreen();
  return out;
}

/** Puts back what was there before the last "replace everything". */
export async function undoImport(): Promise<boolean> {
  const store = getStore();
  if (!store) return false;
  const id = await store.getMeta('lastImportSnapshot');
  if (typeof id !== 'number') return false;
  const ok = await store.restoreSnapshot(id);
  if (ok) {
    await store.setMeta('lastImportSnapshot', null);
    await reloadDrawings();
    await reloadGame();
    refreshScreen();
  }
  return ok;
}

export const canUndoImport = async (): Promise<boolean> =>
  typeof (await getStore()?.getMeta('lastImportSnapshot')) === 'number';
