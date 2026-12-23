import { describe, expect, it } from 'vitest';
import { en } from '../../src/i18n/en';
import { nl } from '../../src/i18n/nl';

const blanks = (text: string): string[] => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1] as string).sort();

describe('the two languages', () => {
  it('have the same lines', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(nl).sort());
  });

  it('fill in the same numbers and names in every line', () => {
    const uneven = Object.keys(nl).filter(
      (key) =>
        blanks(nl[key as keyof typeof nl]).join() !==
        blanks((en as Record<string, string>)[key] ?? '').join(),
    );
    expect(uneven).toEqual([]);
  });

  it('call the guide by the name of their own language', () => {
    const named = (table: Record<string, string>, name: RegExp) =>
      Object.keys(table).filter((key) => name.test(table[key] as string));
    expect(named(en, /\bStip\b/)).toEqual([]);
    expect(named(nl, /\bDot\b/)).toEqual([]);
  });

  it('write sums the Dutch way', () => {
    const all = [...Object.values(nl), ...Object.values(en)];
    expect(all.filter((text) => text.includes('÷'))).toEqual([]);
  });
});
