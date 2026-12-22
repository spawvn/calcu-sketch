/** Where the game is running: installed from the Home Screen, or in a browser tab. */
import { isStandalone } from './insets';

/** An iPad or iPhone. An iPad calls itself a Mac, so touch points give it away. */
export function isAppleTablet(
  nav: Pick<Navigator, 'userAgent' | 'platform' | 'maxTouchPoints'> = navigator,
): boolean {
  return /iPad|iPhone|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
}

/**
 * True in an ordinary Safari tab on an iPad or iPhone. Drawings are not safe there: the tab's data is kept
 * apart from the installed app and is wiped after seven days without a visit (docs/PLAN.md §6.4, rule 10).
 */
export const needsInstall = (): boolean => isAppleTablet() && !isStandalone();
