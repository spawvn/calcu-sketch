import { describe, expect, it } from 'vitest';
import {
  DIV_FACTS,
  digitsOf,
  divId,
  divsOfMul,
  divTable,
  isTrackedFact,
  MUL_FACTS,
  mulId,
  mulOfDiv,
  mulTable,
  parseItem,
  roundParts,
  shareItem,
  splitSizeOf,
} from '../../src/core/items';

describe('items', () => {
  it('tracks the 36 multiplication facts with both factors from 2 to 9', () => {
    expect(MUL_FACTS).toHaveLength(36);
    expect(new Set(MUL_FACTS).size).toBe(36);
    for (const id of MUL_FACTS) {
      const item = parseItem(id);
      expect(item.kind).toBe('mul');
      if (item.kind === 'mul') {
        expect(item.a).toBeGreaterThanOrEqual(2);
        expect(item.b).toBeLessThanOrEqual(9);
        expect(item.a).toBeLessThanOrEqual(item.b);
        expect(item.tracked).toBe(true);
      }
    }
  });

  it('tracks the 64 division facts that belong to them', () => {
    expect(DIV_FACTS).toHaveLength(64);
    expect(new Set(DIV_FACTS).size).toBe(64);
    for (const id of DIV_FACTS) expect(MUL_FACTS).toContain(mulOfDiv(id));
  });

  it('gives a fact and its turn-around one id', () => {
    expect(mulId(7, 6)).toBe('m:6:7');
    expect(mulId(6, 7)).toBe('m:6:7');
  });

  it('keeps 42 : 7 and 42 : 6 apart, both on 6 × 7', () => {
    expect(divsOfMul('m:6:7')).toEqual(['d:42:7', 'd:42:6']);
    expect(divsOfMul('m:7:7')).toEqual(['d:49:7']);
    expect(mulOfDiv('d:42:7')).toBe('m:6:7');
    expect(mulOfDiv('d:42:6')).toBe('m:6:7');
  });

  it('leaves × 1 and × 10 without a box', () => {
    expect(isTrackedFact(mulId(1, 7))).toBe(false);
    expect(isTrackedFact(mulId(7, 10))).toBe(false);
    expect(isTrackedFact(divId(70, 7))).toBe(false);
    expect(isTrackedFact(divId(7, 7))).toBe(false);
    expect(isTrackedFact('m:6:7')).toBe(true);
    expect(isTrackedFact('d:42:6')).toBe(true);
  });

  it('lists a table: eight facts each', () => {
    expect(mulTable(7)).toHaveLength(8);
    expect(mulTable(7)).toContain('m:6:7');
    expect(mulTable(7)).toContain('m:7:9');
    expect(divTable(7)).toEqual([
      'd:14:7',
      'd:21:7',
      'd:28:7',
      'd:35:7',
      'd:42:7',
      'd:49:7',
      'd:56:7',
      'd:63:7',
    ]);
  });

  it('reads tens and hundreds sums and finds their small sum', () => {
    expect(parseItem('tm:4:30')).toMatchObject({
      kind: 'tensMul',
      product: 120,
      digit: 3,
      zeros: 1,
      fact: 'm:3:4',
    });
    expect(parseItem('tm:3:700')).toMatchObject({ product: 2100, digit: 7, zeros: 2, fact: 'm:3:7' });
    expect(parseItem('td:120:4')).toMatchObject({
      kind: 'tensDiv',
      quotient: 30,
      digit: 3,
      zeros: 1,
      fact: 'd:12:4',
    });
    expect(parseItem('td:4500:9')).toMatchObject({ quotient: 500, digit: 5, zeros: 2, fact: 'd:45:9' });
    expect(parseItem('td:800:4')).toMatchObject({ quotient: 200, digit: 2, fact: 'd:8:4' });
  });

  it('sorts divisions into small and big splits by their answer', () => {
    expect(parseItem('sp:52:4')).toMatchObject({ kind: 'split', quotient: 13, size: 'small' });
    expect(parseItem('sp:168:7')).toMatchObject({ quotient: 24, size: 'small' });
    expect(parseItem('sp:156:4')).toMatchObject({ quotient: 39, size: 'big' });
    expect(parseItem('sp:936:4')).toMatchObject({ quotient: 234, size: 'big' });
    expect(splitSizeOf(29)).toBe('small');
    expect(splitSizeOf(30)).toBe('big');
  });

  it('reads divisions with a rest, split multiplications and ladders', () => {
    expect(parseItem('rd:26:4')).toMatchObject({ kind: 'rem', quotient: 6, rest: 2 });
    expect(parseItem('rd:826:9')).toMatchObject({ quotient: 91, rest: 7 });
    expect(parseItem('sm:4:67')).toMatchObject({ kind: 'splitMul', tens: 60, ones: 7, product: 268 });
    expect(parseItem('ld:4:h')).toMatchObject({ kind: 'ladder', divisor: 4, hundreds: true });
    expect(parseItem('ld:6')).toMatchObject({ divisor: 6, hundreds: false });
  });

  it('refuses ids that are not valid items', () => {
    for (const bad of [
      '',
      'x:1:2',
      'm:7:6',
      'd:43:7',
      'sp:52:5',
      'sp:36:4',
      'rd:24:4',
      'sm:4:60',
      'td:130:4',
      'tm:4:35',
    ])
      expect(() => parseItem(bad), bad).toThrow();
  });

  it('names the item a share step is evidence for', () => {
    expect(shareItem(36, 4)).toBe('d:36:4');
    expect(shareItem(120, 4)).toBe('td:120:4');
    expect(shareItem(800, 4)).toBe('td:800:4');
    expect(shareItem(44, 4)).toBeNull();
    expect(shareItem(38, 4)).toBeNull();
  });

  it('splits round numbers and counts digits', () => {
    expect(roundParts(700)).toEqual({ digit: 7, zeros: 2 });
    expect(roundParts(30)).toEqual({ digit: 3, zeros: 1 });
    expect(roundParts(35)).toBeNull();
    expect(roundParts(7)).toBeNull();
    expect(digitsOf(0)).toBe(1);
    expect(digitsOf(39)).toBe(2);
    expect(digitsOf(234)).toBe(3);
  });
});
