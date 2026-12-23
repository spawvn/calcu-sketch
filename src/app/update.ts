/**
 * A new version that is waiting is put in only where nothing can be lost: on the cover or the map, with
 * every drawing written first (docs/PLAN.md §6.4, rule 8). Never during a page, a stroke or a save.
 */
import { effect } from '@preact/signals';
import { applyUpdateIfReady, lookForUpdate, updateReady } from '../platform/pwa';
import type { Screen } from './nav';
import { showing } from './screens';
import { getStore } from './services';

const RETURN_KEY = 'cs-after-update';

/**
 * Screens with nothing open, where one reload costs the player nothing: the cover, and the map once it has
 * nothing new to show (a map that is about to paint the place just won waits for the next quiet moment).
 */
export function safeForUpdate(s: Screen | undefined): boolean {
  if (!s) return false;
  return s.name === 'cover' || (s.name === 'map' && !s.news);
}

let applying = false;

/** Applies the waiting version by hand, from "Update now" on the parent page. */
export async function updateNow(byItself = false): Promise<boolean> {
  if (applying || !updateReady.value) return false;
  applying = true;
  const store = getStore();
  await store?.flush();
  // putting an update in is a reload: never while something the player made is only in memory, and, when
  // nobody asked for it, never if the player has walked on to another screen meanwhile
  if (store?.owing || (byItself && !safeForUpdate(showing.peek()?.screen))) {
    applying = false;
    return false;
  }
  try {
    const name = showing.peek()?.screen.name;
    if (name) sessionStorage.setItem(RETURN_KEY, name);
  } catch {
    // no session storage: the game starts on its cover after the update
  }
  const ok = applyUpdateIfReady();
  if (!ok) applying = false;
  return ok;
}

/** After an update: the screen the player was on when it was put in, so the reload is not felt. Read once. */
export function screenAfterUpdate(): string | null {
  try {
    const name = sessionStorage.getItem(RETURN_KEY);
    sessionStorage.removeItem(RETURN_KEY);
    return name;
  } catch {
    return null;
  }
}

export function watchForUpdate(): void {
  effect(() => {
    if (!updateReady.value) return;
    if (safeForUpdate(showing.value?.screen)) void updateNow(true);
  });
  // Every arrival on the cover or the map is a moment to ask whether there is a newer version. One that is
  // found downloads in the background and is put in by the rule above: at once if the player is still there,
  // and otherwise the next time they are.
  effect(() => {
    const name = showing.value?.screen.name;
    if (name === 'cover' || name === 'map') lookForUpdate();
  });
}
