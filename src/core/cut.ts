/**
 * The rules of the cut (docs/PLAN.md §3.3), as plain arithmetic.
 * "What is left" may carry a rest that nobody can share (chapter 6): the rules then apply to the part that can be shared.
 */

/** The part of a number the divisor can share: 158 for 4 is 156. */
export const fairPart = (n: number, divisor: number): number => n - (n % divisor);

/** A fair chunk is a multiple of the divisor, bigger than zero and not bigger than what is left. */
export function isFairChunk(chunk: number, divisor: number, left: number): boolean {
  return Number.isInteger(chunk) && chunk > 0 && chunk <= left && chunk % divisor === 0;
}

/** An easy chunk is the divisor times 1 to 10, times 20 to 90 in tens, or times 100 to 900 in hundreds. */
export function isEasyChunk(chunk: number, divisor: number): boolean {
  if (!Number.isInteger(chunk) || chunk <= 0 || chunk % divisor !== 0) return false;
  const times = chunk / divisor;
  if (times <= 10) return true;
  if (times < 100) return times % 10 === 0;
  return times <= 900 && times % 100 === 0;
}

/** Cutting is over when what is left is too small to share or is an easy chunk (plus, at most, a rest). */
export function cuttingIsOver(left: number, divisor: number): boolean {
  return left < divisor || isEasyChunk(fairPart(left, divisor), divisor);
}

/**
 * The tidy school cut: the largest hundreds chunk that fits (divisor × 100, × 200 …), or else the largest
 * tens chunk (divisor × 10, × 20 …). Null when not even divisor × 10 fits.
 */
export function tidyCut(left: number, divisor: number): number | null {
  const hundreds = Math.min(9, Math.floor(left / (divisor * 100)));
  if (hundreds >= 1) return divisor * 100 * hundreds;
  const tens = Math.min(9, Math.floor(left / (divisor * 10)));
  if (tens >= 1) return divisor * 10 * tens;
  return null;
}

/** The whole tidy route: 936 : 4 → 800, 120, 16. The last entry is what is left at the end (it may hold a rest). */
export function tidyRoute(whole: number, divisor: number): number[] {
  const out: number[] = [];
  let left = whole;
  while (!cuttingIsOver(left, divisor)) {
    const cut = tidyCut(left, divisor);
    if (cut === null) break;
    out.push(cut);
    left -= cut;
  }
  if (left >= divisor) out.push(left);
  return out;
}

/** Notches at the easy cuts that fit: the hundreds when there are any (400, 800), otherwise the tens (40, 80, 120 …). */
export function notches(left: number, divisor: number): number[] {
  const out: number[] = [];
  for (let k = 1; k <= 9 && divisor * 100 * k <= left; k++) out.push(divisor * 100 * k);
  if (out.length > 0) return out;
  for (let k = 1; k <= 9 && divisor * 10 * k <= left; k++) out.push(divisor * 10 * k);
  return out;
}

export interface Rung {
  /** 10, 20 … 90, then 100, 200 … */
  times: number;
  value: number;
}

/**
 * Stip's ladder for a divisor, written the way school counts: 10 × 4 = 40, 20 × 4 = 80 …,
 * with 100 × 4 and 200 × 4 on top when the monster is that big. Only rungs that fit are listed.
 */
export function ladder(divisor: number, monster: number): Rung[] {
  const out: Rung[] = [];
  for (let k = 1; k <= 9 && divisor * 10 * k <= monster; k++)
    out.push({ times: 10 * k, value: divisor * 10 * k });
  for (let k = 1; k <= 9 && divisor * 100 * k <= monster; k++)
    out.push({ times: 100 * k, value: divisor * 100 * k });
  return out;
}

export type CutError = 'chunkZero' | 'chunkTooBig' | 'chunkWhole' | 'chunkNotFair';

export type CutVerdict =
  | { ok: true; tidy: boolean }
  | {
      ok: false;
      error: CutError;
      /** For a chunk that cannot be shared fairly: the drops left over after the try. */
      leftover: number;
    };

/**
 * Judges a typed chunk. `first` is true for the first cut of a monster, which may not be the whole of it.
 * A chunk that is not fair is never trimmed to fit: it is refused and asked again.
 */
export function checkCut(chunk: number, left: number, divisor: number, first: boolean): CutVerdict {
  if (chunk === 0) return { ok: false, error: 'chunkZero', leftover: 0 };
  if (chunk > left) return { ok: false, error: 'chunkTooBig', leftover: 0 };
  if (first && (chunk === left || chunk === fairPart(left, divisor)))
    return { ok: false, error: 'chunkWhole', leftover: 0 };
  if (chunk % divisor !== 0) return { ok: false, error: 'chunkNotFair', leftover: chunk % divisor };
  return { ok: true, tidy: chunk === tidyCut(left, divisor) };
}
