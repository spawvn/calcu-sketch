/**
 * What kind of wrong a wrong number is (docs/PLAN.md §3.3 and §4.4).
 * Two answers come out of it: how the typed number plays out on the page (the act-out),
 * and the first error type that fits, in the plan's order, which decides what Stip says.
 */

/** A slip Stip can name. */
export type Slip = 'swapped' | 'lostZero' | 'extraZero' | 'added' | 'nextDoor' | 'offByFew';

/** How a wrong number plays out on the page. */
export type ActOut =
  | 'tooFew'
  | 'tooMany'
  | 'wild'
  | 'chunkTooBig'
  | 'chunkNotFair'
  | 'chunkZero'
  | 'chunkWhole'
  | 'shareTooSmall'
  | 'shareTooBig'
  | 'wrongLeft'
  | 'wrongTotal'
  | 'restTooBig'
  | 'forgotShare';

export type ErrorType = Slip | ActOut;

export interface Classified {
  /** The first error type that fits. Equal to `actOut` when no slip is recognised. */
  error: ErrorType;
  actOut: ActOut;
}

/**
 * Digits swapped: the last two digits change places (24 for 42, 243 for 234).
 * A number that ends in a zero or in a double digit has no swapped form to recognise.
 */
export function isSwapped(typed: number, expected: number): boolean {
  if (typed === expected || expected < 10 || typed < 10) return false;
  const e = String(expected);
  const t = String(typed);
  if (e.length !== t.length) return false;
  const n = e.length;
  return e.slice(0, n - 2) === t.slice(0, n - 2) && e[n - 1] === t[n - 2] && e[n - 2] === t[n - 1];
}

/** Lost a zero: a factor of ten (or a hundred) is missing. */
export const lostZero = (typed: number, expected: number): boolean =>
  typed > 0 && (typed * 10 === expected || typed * 100 === expected);

/** A zero too many: the answer is ten or a hundred times too big. */
export const extraZero = (typed: number, expected: number): boolean =>
  expected > 0 && (typed === expected * 10 || typed === expected * 100);

/** The slips that can be read off the two numbers alone, in the plan's order. */
function digitSlip(typed: number, expected: number): Slip | null {
  if (isSwapped(typed, expected)) return 'swapped';
  if (lostZero(typed, expected)) return 'lostZero';
  if (extraZero(typed, expected)) return 'extraZero';
  return null;
}

/** Too few, too many, or wildly off: more than double, and more than ten over. */
export function stampActOut(typed: number, expected: number): ActOut {
  if (typed < expected) return 'tooFew';
  return typed > expected * 2 && typed - expected > 10 ? 'wild' : 'tooMany';
}

/**
 * A wrong answer to a multiplication a × b (a table fact, or a tens sum such as 4 × 30).
 * `step` is how far the next-door fact lies on the second factor: 1 for 6 × 7, 10 for 4 × 30, 100 for 3 × 700.
 */
export function classifyProduct(typed: number, a: number, b: number, step = 1): Classified {
  const expected = a * b;
  const actOut = stampActOut(typed, expected);
  const slip = digitSlip(typed, expected);
  if (slip) return { error: slip, actOut };
  if (typed === a + b) return { error: 'added', actOut };
  const nextDoor = [(a + 1) * b, (a - 1) * b, a * (b + step), a * (b - step)];
  if (nextDoor.includes(typed)) return { error: 'nextDoor', actOut };
  if (Math.abs(typed - expected) <= 2) return { error: 'offByFew', actOut };
  return { error: actOut, actOut };
}

/**
 * A wrong share: chunk : divisor. `step` is the gap to the next-door fact: 1 for 36 : 4, 10 for 120 : 4.
 */
export function classifyShare(typed: number, chunk: number, divisor: number, step = 1): Classified {
  const expected = Math.floor(chunk / divisor);
  const actOut: ActOut = typed < expected ? 'shareTooSmall' : 'shareTooBig';
  const slip = digitSlip(typed, expected);
  if (slip) return { error: slip, actOut };
  if (Math.abs(typed - expected) === step) return { error: 'nextDoor', actOut };
  if (Math.abs(typed - expected) <= 2) return { error: 'offByFew', actOut };
  return { error: actOut, actOut };
}

/** A wrong "what is left" after a cut. */
export function classifyLeft(typed: number, expected: number): Classified {
  return { error: digitSlip(typed, expected) ?? 'wrongLeft', actOut: 'wrongLeft' };
}

/** A wrong total of the shares. Typing one of the shares means another was forgotten. */
export function classifyTotal(typed: number, shares: readonly number[]): Classified {
  const expected = shares.reduce((sum, s) => sum + s, 0);
  if (shares.length > 1 && shares.includes(typed)) return { error: 'forgotShare', actOut: 'forgotShare' };
  return { error: digitSlip(typed, expected) ?? 'wrongTotal', actOut: 'wrongTotal' };
}

/**
 * A wrong answer to a whole division typed in one box (method level 5).
 * `partials` are the shares of the tidy route: typing one of them means the others were forgotten.
 */
export function classifyQuotient(
  typed: number,
  whole: number,
  divisor: number,
  partials: readonly number[],
): Classified {
  const expected = Math.floor(whole / divisor);
  const actOut: ActOut = typed < expected ? 'shareTooSmall' : 'shareTooBig';
  if (partials.length > 1 && partials.includes(typed)) return { error: 'forgotShare', actOut: 'forgotShare' };
  const slip = digitSlip(typed, expected);
  if (slip) return { error: slip, actOut };
  if (Math.abs(typed - expected) <= 2) return { error: 'offByFew', actOut };
  return { error: actOut, actOut };
}

/**
 * A wrong rest behind an answer that is right. Whatever was typed, the slip is in the subtraction, and the
 * balance shows it: 6 × 4 and the typed rest against the 26 there were. A rest that is not smaller than the
 * divisor also breaks the rule of a rest, and is counted as that; it is not acted out as "every bed can have
 * one more", because with the right answer in front of it no bed can.
 */
export function classifyRest(typed: number, divisor: number): Classified {
  return { error: typed >= divisor ? 'restTooBig' : 'wrongLeft', actOut: 'wrongLeft' };
}
