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
import { getStore, reloadDrawings, trouble } from './services';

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

/** True while an import or its undo is at work: a second tap must not start another on top of it. */
let busy = false;

async function reload(): Promise<void> {
  await reloadDrawings();
  if (!(await reloadGame())) trouble.value = 'unreadable';
  refreshScreen();
}

export async function importBackup(save: SaveFile, how: 'add' | 'replace'): Promise<ImportResult> {
  const store = getStore();
  if (!store || store.readOnly || busy) return { how: 'none' };
  busy = true;
  try {
    let out: ImportResult;
    if (how === 'add') out = { how, result: await store.addDrawings(save) };
    else {
      // the snapshot of what was there, the swap and "this was the last import" are the store's business
      await store.replaceAll(save);
      out = { how };
    }
    await reload();
    return out;
  } catch {
    return { how: 'none' };
  } finally {
    busy = false;
  }
}

/**
 * Puts back what was there before the last "replace everything". What is there now is kept the same way,
 * so doing it twice ends where it began: nothing made in between is lost.
 */
export async function undoImport(): Promise<boolean> {
  const store = getStore();
  if (!store || busy) return false;
  busy = true;
  try {
    const id = await store.getMeta('lastImportSnapshot');
    if (typeof id !== 'number') return false;
    const ok = (await store.restoreSnapshot(id)) !== null;
    if (ok) await reload();
    return ok;
  } catch {
    return false;
  } finally {
    busy = false;
  }
}

export const canUndoImport = async (): Promise<boolean> =>
  typeof (await getStore()?.getMeta('lastImportSnapshot')) === 'number';
