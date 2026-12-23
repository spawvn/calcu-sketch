/**
 * Offline copy and updates. A new version is fetched in the background and waits. It is only ever applied
 * between pages (docs/PLAN.md §6.4, rule 8): the cover and the map call applyUpdateIfReady().
 *
 * The game asks whether there is a newer version when it is opened, when it comes back into view, and every
 * time the cover or the map is reached (`lookForUpdate`).
 */
import { signal } from '@preact/signals';

export const updateReady = signal(false);
export const offlineReady = signal(false);

let apply: ((reload?: boolean) => Promise<void>) | null = null;

/** No more than one question to the server in this many milliseconds. */
const LOOK_GAP_MS = 30_000;
let lookedAt = Number.NEGATIVE_INFINITY;
/** Asks the server for a newer version. Null until the offline copy is registered: there is nobody to ask. */
let look: (() => void) | null = null;

/**
 * Asks whether there is a newer version. It costs one small request, so it can be asked often; walking
 * to and fro between the cover and the map still asks only once in half a minute. Without a connection
 * nothing happens, and the game goes on with the version it has.
 */
export function lookForUpdate(): void {
  if (!look || updateReady.value) return;
  const now = performance.now();
  if (now - lookedAt < LOOK_GAP_MS) return;
  lookedAt = now;
  look();
}

export async function initPwa(): Promise<void> {
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return;
  try {
    const { registerSW } = await import('virtual:pwa-register');
    apply = registerSW({
      immediate: true,
      onNeedRefresh() {
        updateReady.value = true;
      },
      onOfflineReady() {
        offlineReady.value = true;
      },
      onRegisteredSW(_url, registration) {
        if (!registration) return;
        if (registration.active) offlineReady.value = true;
        look ??= () => void registration.update().catch(() => {});
        // An installed app is usually resumed, not relaunched: look for an update whenever it comes back.
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') lookForUpdate();
        });
      },
    });
  } catch {
    // no offline copy on this browser; the game still runs
  }
}

/** For tests: behaves as if a new version had just finished downloading. `how` stands in for the reload. */
export function pretendUpdate(how: () => void): void {
  apply = async () => how();
  updateReady.value = true;
}

/** For tests: the next time the game asks, there is a new version, downloaded at once. `how` as above. */
export function pretendNewVersion(how: () => void): void {
  lookedAt = Number.NEGATIVE_INFINITY;
  look = () => pretendUpdate(how);
}

/** Reloads into the waiting version, if there is one. Only call between pages. */
export function applyUpdateIfReady(): boolean {
  if (!updateReady.value || !apply) return false;
  void apply(true);
  return true;
}
