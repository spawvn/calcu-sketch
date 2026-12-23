/**
 * Calm mode: less motion. Asked for by the device ("reduce motion") or on the grown-ups page. Pages change
 * without turning, living drawings stop shimmering, and there is less confetti.
 */
const device = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
let asked = false;

export const isCalm = (): boolean => device || asked;
export const setCalm = (on: boolean): void => {
  asked = on;
};
