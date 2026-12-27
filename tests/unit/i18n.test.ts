import { describe, expect, it } from 'vitest';
import { PAGES_PER_CHAPTER, pageId, STORY_CHAPTERS } from '../../src/core/story';
import { keepSums } from '../../src/i18n';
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

  it.each([nl, en])('end every page of the story on a line of its own', (table) => {
    const lines: Record<string, string> = table;
    const ends: (string | undefined)[] = [];
    for (let c = 1; c <= STORY_CHAPTERS; c++)
      for (let p = 1; p <= PAGES_PER_CHAPTER; p++) ends.push(lines[`page.${pageId(c, p)}.done`]);
    expect(ends).not.toContain(undefined);
    expect(new Set([...ends, lines['play.done']]).size).toBe(ends.length + 1);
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

describe('a sum in a line that is shown', () => {
  const NB = '\u00a0';
  it('is not broken in the middle, and its answer stays with the equals sign', () => {
    expect(keepSums('156 : 4')).toBe(`156${NB}:${NB}4`);
    expect(keepSums('Tens and hundreds (4 × 30, 120 : 4)')).toBe(
      `Tens and hundreds (4${NB}×${NB}30, 120${NB}:${NB}4)`,
    );
    expect(keepSums('26 : 4 = 6. Hoeveel blijft er over?')).toBe(
      `26${NB}:${NB}4 =${NB}6. Hoeveel blijft er over?`,
    );
    expect(keepSums('2 × 3 = ?')).toBe(`2${NB}×${NB}3 =${NB}?`);
  });

  it('may still be broken at a plus, so that a long line of working out fits a narrow bubble', () => {
    expect(keepSums('6 × 14 = 6 × 10 + 6 × 4')).toBe(`6${NB}×${NB}14 =${NB}6${NB}×${NB}10 + 6${NB}×${NB}4`);
  });

  it('leaves the colon and the numbers of an ordinary sentence alone', () => {
    for (const text of [
      'Verdieping 13: zo hoog kwam je nog nooit!',
      'Nog 2 over.',
      'Niveau 1: met hulp, 4: op de schoolmanier.',
      'Dat is 2 plus 3. Wij zoeken 2 keer 3.',
    ])
      expect(keepSums(text)).toBe(text);
  });
});
