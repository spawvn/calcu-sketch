import type { Insets } from '../core/layout';

let probe: HTMLDivElement | null = null;

/**
 * The areas the system draws over (status bar, home indicator), read from CSS. The probe stays in the page:
 * the stage asks again every half second, because an installed app that starts from its offline copy can
 * run before the system has said where its status bar is.
 */
export function readInsets(): Insets {
  if (!probe?.isConnected) {
    probe = document.createElement('div');
    probe.style.cssText =
      'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
      'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.appendChild(probe);
  }
  const cs = getComputedStyle(probe);
  const n = (v: string) => Number.parseFloat(v) || 0;
  return {
    top: n(cs.paddingTop),
    right: n(cs.paddingRight),
    bottom: n(cs.paddingBottom),
    left: n(cs.paddingLeft),
  };
}

/** True when the game runs from its Home Screen icon rather than in a browser tab. */
export function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
}
