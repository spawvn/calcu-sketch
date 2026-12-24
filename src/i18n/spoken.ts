/**
 * A line as the voice should say it. The caption keeps the signs of the workbook (`156 : 4`, `3/4`, `−`);
 * the device voice does not know them. Measured on the Dutch and the English voice of the iPad's family:
 * the divide sign is a pause and nothing more, the minus sign is skipped, a fraction is "three slash four",
 * and "about equal" is skipped. So those are given to the voice in words. The Dutch voice also reads a bare
 * "m" and "l" as the letters, and the English one does not know a unit with a small 2 or 3. What the voices
 * do read well is left alone: `×`, `+`, `%`, a clock time, "cm" and "kg" behind a number.
 *
 * No pattern here looks behind itself (`(?<=`, `(?<!`): Safari before 16.4 cannot read such a pattern, and
 * then the whole game does not load. What comes before is caught and put back instead.
 */
import type { Lang } from './index';

/** A number as the texts write it: 156, 1.250.000, 0,75. */
const NUM = String.raw`\d[\d.,]*\d|\d`;

interface Words {
  /** "schaal 1 : 200" is a ratio, not a division. */
  scale: RegExp;
  scaleTo: string;
  divide: string;
  minus: string;
  about: string;
  equals: string | null;
  and: string;
  fraction: (n: number, d: number) => string;
  /** Whatever else this voice needs spelled out, before the rest is done. */
  first: (text: string) => string;
}

/** "€ 11,94" as it is said: 11 euro 94, 3 euro 5, 3 euro. Not "eleven comma ninety-four euro". */
const amounts = (text: string, euro: (n: number) => string): string =>
  text.replace(/€\s?(\d+),(\d\d)(?!\d)/g, (_, whole: string, cents: string) =>
    Number(cents) === 0
      ? `${whole} ${euro(Number(whole))}`
      : `${whole} ${euro(Number(whole))} ${Number(cents)}`,
  );

const EN_PARTS: Record<number, string> = {
  3: 'third',
  5: 'fifth',
  6: 'sixth',
  7: 'seventh',
  8: 'eighth',
  9: 'ninth',
  10: 'tenth',
  11: 'eleventh',
  12: 'twelfth',
  15: 'fifteenth',
  16: 'sixteenth',
  20: 'twentieth',
  25: 'twenty-fifth',
  50: 'fiftieth',
  100: 'hundredth',
  1000: 'thousandth',
};

const EN_UNITS: Record<string, string> = {
  mm: 'millimetres',
  cm: 'centimetres',
  dm: 'decimetres',
  m: 'metres',
  km: 'kilometres',
};

const enOrdinal = (d: number): string => {
  const two = d % 100;
  const end = two >= 11 && two <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][d % 10] ?? 'th');
  return `${d}${end}`;
};

const WORDS: Record<Lang, Words> = {
  nl: {
    scale: new RegExp(String.raw`(schaal(?:\s+van)?)\s+(${NUM})\s:\s(${NUM})`, 'gi'),
    scaleTo: 'op',
    divide: 'gedeeld door',
    minus: 'min',
    about: 'is ongeveer',
    // "is gelijk aan" is what the voice makes of it; at school it is "is"
    equals: 'is',
    and: 'en',
    // "3 4e" is read as "drie vierde", "7 20e" as "zeven twintigste"
    fraction: (n, d) => (d === 2 ? (n === 1 ? 'een half' : `${n} tweede`) : `${n} ${d}e`),
    first: (text) =>
      amounts(text, () => 'euro')
        // "8 m lang" is read as "acht em lang", and "2 l" as "twee el"; m² and m³ are read well
        .replace(/(^|[^\p{L}\d'’])m(?![\p{L}\d'’²³])/gu, '$1meter')
        .replace(/(^|[^\p{L}\d'’])l(?![\p{L}\d'’])/gu, '$1liter'),
  },
  en: {
    scale: new RegExp(String.raw`(scale(?:\s+of)?)\s+(${NUM})\s:\s(${NUM})`, 'gi'),
    scaleTo: 'to',
    divide: 'divided by',
    minus: 'minus',
    about: 'is about',
    equals: null,
    and: 'and',
    fraction: (n, d) => {
      const one = n === 1;
      if (d === 2) return one ? '1 half' : `${n} halves`;
      if (d === 4) return one ? '1 quarter' : `${n} quarters`;
      const part = EN_PARTS[d] ?? enOrdinal(d);
      return `${n} ${part}${one ? '' : 's'}`;
    },
    first: (text) =>
      amounts(text, (n) => (n === 1 ? 'euro' : 'euros'))
        .replace(
          /\b(mm|cm|dm|m|km)([²³])/g,
          (_, unit: string, power: string) =>
            `${power === '²' ? 'square' : 'cubic'} ${EN_UNITS[unit] ?? unit}`,
        )
        .replace(/(\d\s?)dm\b/g, '$1decimetres')
        // The numbers are written the Dutch way in both languages. An English voice reads "17,5" as two
        // numbers and "100.000" as a hundred point nought: it gets 17.5 and 100000.
        .replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1')
        .replace(/(\d),(?=\d)/g, '$1.'),
  },
};

/** The words the voice is given for a line of the game. */
export function spoken(text: string, lang: Lang): string {
  const w = WORDS[lang];
  let out = w
    .first(text)
    .replace(w.scale, `$1 $2 ${w.scaleTo} $3`)
    // a whole number with a fraction behind it: 1 1/5
    .replace(
      /(^|[^\d/])(\d+)\s(\d+)\/(\d+)(?![\d/])/g,
      (_, pre: string, whole: string, n: string, d: string) =>
        Number(d) > 0 ? `${pre}${whole} ${w.and} ${w.fraction(Number(n), Number(d))}` : _,
    )
    .replace(/(^|[^\d/])(\d+)\/(\d+)(?![\d/])/g, (_, pre: string, n: string, d: string) =>
      Number(d) > 0 ? `${pre}${w.fraction(Number(n), Number(d))}` : _,
    )
    // the divide sign stands free, with a space on either side; a colon that ends a clause leans on its word
    .replace(/(^|\s):(?=\s)/g, `$1${w.divide}`)
    .replace(/−/g, w.minus)
    .replace(/≈/g, w.about);
  if (w.equals) out = out.replace(/(^|\s)=(?=\s)/g, `$1${w.equals}`);
  return out;
}
