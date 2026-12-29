/** Where the game is running: installed from the Home Screen, or in a browser tab. */
import { isStandalone } from './insets';

/** An iPad or iPhone. An iPad calls itself a Mac, so touch points give it away. */
export function isAppleTablet(
  nav: Pick<Navigator, 'userAgent' | 'platform' | 'maxTouchPoints'> = navigator,
): boolean {
  return /iPad|iPhone|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
}

/**
 * An Android tablet. Chrome on a large one asks for the desktop version of a site by itself and then calls the
 * tablet a Linux computer: touch points give it away. A Chromebook says so itself.
 */
export function isAndroid(nav: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> = navigator): boolean {
  return /Android/.test(nav.userAgent) || (/X11; Linux/.test(nav.userAgent) && nav.maxTouchPoints > 1);
}

/**
 * True where the page about installing comes first: in an ordinary Safari tab on an iPad or iPhone. Drawings are not safe there: the tab's data is kept
 * apart from the installed app and is wiped after seven days without a visit (docs/PLAN.md §6.4, rule 10).
 * On Android the tab and the installed game share what they keep, so there it is advice, for a new game only.
 */
export const needsInstall = (isNew: boolean): boolean =>
  !isStandalone() && (isAppleTablet() || (isNew && isAndroid()));
