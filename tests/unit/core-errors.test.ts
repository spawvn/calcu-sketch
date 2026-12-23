import { describe, expect, it } from 'vitest';
import {
  classifyLeft,
  classifyProduct,
  classifyQuotient,
  classifyRest,
  classifyShare,
  classifyTotal,
  extraZero,
  isSwapped,
  lostZero,
  stampActOut,
} from '../../src/core/errors';

describe('error types', () => {
  it('acts a wrong product out as too few, too many or wildly off', () => {
    expect(stampActOut(40, 42)).toBe('tooFew');
    expect(stampActOut(48, 42)).toBe('tooMany');
    expect(stampActOut(84, 42)).toBe('tooMany');
    expect(stampActOut(420, 42)).toBe('wild');
    expect(stampActOut(13, 6)).toBe('tooMany');
    expect(stampActOut(60, 6)).toBe('wild');
  });

  it('spots swapped digits: 24 for 42', () => {
    expect(isSwapped(24, 42)).toBe(true);
    expect(isSwapped(243, 234)).toBe(true);
    expect(isSwapped(42, 42)).toBe(false);
    expect(isSwapped(4, 42)).toBe(false);
    expect(isSwapped(240, 42)).toBe(false);
    expect(classifyProduct(24, 6, 7)).toEqual({ error: 'swapped', actOut: 'tooFew' });
  });

  it('spots a lost zero and a zero too many', () => {
    expect(lostZero(12, 120)).toBe(true);
    expect(lostZero(21, 2100)).toBe(true);
    expect(extraZero(1200, 120)).toBe(true);
    expect(classifyProduct(12, 4, 30, 10)).toEqual({ error: 'lostZero', actOut: 'tooFew' });
    expect(classifyShare(3, 120, 4, 10)).toEqual({ error: 'lostZero', actOut: 'shareTooSmall' });
    expect(classifyProduct(1200, 4, 30, 10)).toEqual({ error: 'extraZero', actOut: 'wild' });
  });

  it('spots adding instead of multiplying: 6 × 7 = 13', () => {
    expect(classifyProduct(13, 6, 7)).toEqual({ error: 'added', actOut: 'tooFew' });
  });

  it('spots a next-door fact: 6 × 7 = 48, 35, 36 or 49', () => {
    for (const typed of [48, 35, 36, 49])
      expect(classifyProduct(typed, 6, 7).error, String(typed)).toBe('nextDoor');
    expect(classifyProduct(150, 4, 30, 10).error).toBe('nextDoor');
    expect(classifyProduct(90, 4, 30, 10).error).toBe('nextDoor');
  });

  it('spots a small gap', () => {
    expect(classifyProduct(41, 6, 7).error).toBe('offByFew');
    expect(classifyProduct(44, 6, 7).error).toBe('offByFew');
  });

  it('falls back on too few, too many, wildly off', () => {
    expect(classifyProduct(30, 6, 7)).toEqual({ error: 'tooFew', actOut: 'tooFew' });
    expect(classifyProduct(60, 6, 7)).toEqual({ error: 'tooMany', actOut: 'tooMany' });
    expect(classifyProduct(99, 6, 7)).toEqual({ error: 'wild', actOut: 'wild' });
  });

  it('checks the types in the order of the plan: swapped, lost zero, added, next-door, small gap', () => {
    // 2 × 6 = 12; 21 is both the reverse and nothing else: swapped wins over everything.
    expect(classifyProduct(21, 2, 6).error).toBe('swapped');
    // 3 × 4 = 12; 7 is the sum.
    expect(classifyProduct(7, 3, 4).error).toBe('added');
    // 2 × 3 = 6; 5 is the sum and also a small gap: added comes first.
    expect(classifyProduct(5, 2, 3).error).toBe('added');
    // 2 × 2 = 4; 6 is next-door (3 × 2) and also a small gap: next-door comes first.
    expect(classifyProduct(6, 2, 2).error).toBe('nextDoor');
    // 9 × 9 = 81; 18 is the reverse and also the sum: swapped comes first.
    expect(classifyProduct(18, 9, 9).error).toBe('swapped');
  });

  it('classifies a wrong share', () => {
    expect(classifyShare(8, 36, 4)).toEqual({ error: 'nextDoor', actOut: 'shareTooSmall' });
    expect(classifyShare(10, 36, 4)).toEqual({ error: 'nextDoor', actOut: 'shareTooBig' });
    expect(classifyShare(11, 36, 4)).toEqual({ error: 'offByFew', actOut: 'shareTooBig' });
    expect(classifyShare(4, 36, 4)).toEqual({ error: 'shareTooSmall', actOut: 'shareTooSmall' });
    expect(classifyShare(40, 120, 4, 10)).toEqual({ error: 'nextDoor', actOut: 'shareTooBig' });
  });

  it('classifies a wrong subtraction, a wrong total and a forgotten share', () => {
    expect(classifyLeft(46, 36)).toEqual({ error: 'wrongLeft', actOut: 'wrongLeft' });
    expect(classifyLeft(63, 36)).toEqual({ error: 'swapped', actOut: 'wrongLeft' });
    expect(classifyTotal(38, [30, 9])).toEqual({ error: 'wrongTotal', actOut: 'wrongTotal' });
    expect(classifyTotal(93, [30, 9])).toEqual({ error: 'swapped', actOut: 'wrongTotal' });
    expect(classifyTotal(30, [30, 9])).toEqual({ error: 'forgotShare', actOut: 'forgotShare' });
    expect(classifyQuotient(30, 156, 4, [30, 9])).toEqual({ error: 'forgotShare', actOut: 'forgotShare' });
    expect(classifyQuotient(93, 156, 4, [30, 9])).toEqual({ error: 'swapped', actOut: 'shareTooBig' });
    expect(classifyQuotient(20, 156, 4, [30, 9])).toEqual({
      error: 'shareTooSmall',
      actOut: 'shareTooSmall',
    });
  });

  it('a wrong rest behind a right answer is a wrong subtraction: the balance shows it, whatever its size', () => {
    // 26 : 4 = 6 rest 6? No bed can have one more: 6 × 4 and 6 are simply not 26.
    expect(classifyRest(6, 4)).toEqual({ error: 'restTooBig', actOut: 'wrongLeft' });
    expect(classifyRest(4, 4)).toEqual({ error: 'restTooBig', actOut: 'wrongLeft' });
    expect(classifyRest(3, 4)).toEqual({ error: 'wrongLeft', actOut: 'wrongLeft' });
  });
});
