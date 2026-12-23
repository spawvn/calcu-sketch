/**
 * A new version that is waiting is put in only where nothing can be lost: on the cover (later the map too),
 * with every drawing written first (docs/PLAN.md §6.4, rule 8). Never during a page, a stroke or a save.
 */
import { effect } from '@preact/signals';
import { applyUpdateIfReady, updateReady } from '../platform/pwa';
import { showing } from './screens';
import { getStore } from './services';

/** Screens with nothing open, where one reload costs the player nothing. */
const SAFE = new Set(['cover', 'map']);

let applying = false;

/** Applies the waiting version by hand, from "Update now" on the parent page. */
export async function updateNow(): Promise<boolean> {
  if (applying || !updateReady.value) return false;
  applying = true;
  await getStore()?.flush();
  const ok = applyUpdateIfReady();
  if (!ok) applying = false;
  return ok;
}

export function watchForUpdate(): void {
  effect(() => {
    if (!updateReady.value) return;
    const name = showing.value?.screen.name;
    if (name && SAFE.has(name)) void updateNow();
  });
}
