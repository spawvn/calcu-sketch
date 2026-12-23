/**
 * Calm mode: less motion. Asked for by the device ("reduce motion") or on the grown-ups page. Pages change
 * without turning, living drawings stop shimmering, and there is less confetti.
 */
const device = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
let asked = false;

export const isCalm = (): boolean => device || asked;

/** The page's own little movements (Stip's bob, a bubble's pop) read calm mode from a class on the root. */
function mark(): void {
  if (typeof document === 'undefined') return;
  document.documentElement?.classList?.toggle('calm', isCalm());
}

export const setCalm = (on: boolean): void => {
  asked = on;
  mark();
};

mark();
