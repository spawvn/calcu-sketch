/**
 * Offline copy and updates. A new version is fetched in the background and waits. It is only ever applied
 * between pages (docs/PLAN.md §6.4, rule 8): the cover and the map call applyUpdateIfReady().
 */
import { signal } from '@preact/signals';

export const updateReady = signal(false);
export const offlineReady = signal(false);

let apply: ((reload?: boolean) => Promise<void>) | null = null;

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
        // An installed app is usually resumed, not relaunched: look for an update whenever it comes back.
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') registration.update().catch(() => {});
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

/** Reloads into the waiting version, if there is one. Only call between pages. */
export function applyUpdateIfReady(): boolean {
  if (!updateReady.value || !apply) return false;
  void apply(true);
  return true;
}
