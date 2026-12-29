/**
 * The back gesture of an Android tablet: a swipe from the edge of the screen, or the button at the bottom. It
 * does what the arrow in the corner of the page does. Where there is no arrow nothing happens: a swipe that was
 * meant for a line must not close the game. Only where the game begins does the gesture leave it, as in any app.
 *
 * Chrome hands the gesture over through a CloseWatcher, one gesture each. Entries in the history would be the older
 * way, but Chrome steps over those that were made without a touch in between, so a second swipe would leave.
 * Safari knows no CloseWatcher, and an iPad has no such gesture: nothing changes there.
 */
import { effect } from '@preact/signals';
import { screen } from './nav';

interface Watcher {
  onclose: (() => void) | null;
  destroy(): void;
}

/** The screens the gesture leaves the game from. */
const DOORS: ReadonlySet<string> = new Set(['cover', 'lang', 'install']);

/** What the arrow on the screen does, or null where there is none. Kept up to date by the arrow itself. */
export const arrow: { press: (() => void) | null } = { press: null };

export function followBackGesture(): void {
  const Maker = (window as unknown as { CloseWatcher?: new () => Watcher }).CloseWatcher;
  if (!Maker) return;
  let watcher: Watcher | null = null;
  const watch = (): void => {
    if (watcher || DOORS.has(screen.peek().name)) return;
    const w = new Maker();
    w.onclose = () => {
      watcher = null;
      arrow.press?.();
      // the next gesture needs a watcher of its own
      watch();
    };
    watcher = w;
  };
  effect(() => {
    if (DOORS.has(screen.value.name)) {
      watcher?.destroy();
      watcher = null;
    } else watch();
  });
}
