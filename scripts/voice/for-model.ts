/**
 * A piece of text the way the voice model has to be given it. The model reads letters as letters: "cm" is
 * "see em" to it, and it does not know what "×" is. So what is short on the page is written out here.
 * Only for making the sound files; the game never runs this.
 */
import type { Lang } from '../../src/i18n';

const UNITS: Record<Lang, Record<string, string>> = {
  nl: {
    mm: 'millimeter',
    cm: 'centimeter',
    dm: 'decimeter',
    m: 'meter',
    km: 'kilometer',
    ml: 'milliliter',
    cl: 'centiliter',
    dl: 'deciliter',
    l: 'liter',
    mg: 'milligram',
    g: 'gram',
    kg: 'kilogram',
    ha: 'hectare',
  },
  en: {
    mm: 'millimetres',
    cm: 'centimetres',
    dm: 'decimetres',
    m: 'metres',
    km: 'kilometres',
    ml: 'millilitres',
    cl: 'centilitres',
    dl: 'decilitres',
    l: 'litres',
    mg: 'milligrams',
    g: 'grams',
    kg: 'kilograms',
    ha: 'hectares',
  },
};

const POWER: Record<Lang, Record<string, string>> = {
  nl: { '²': 'vierkante', '³': 'kubieke' },
  en: { '²': 'square', '³': 'cubic' },
};

const SIGNS: Record<Lang, [RegExp, string][]> = {
  nl: [
    [/\s*×\s*/g, ' keer '],
    [/✓/g, 'het vinkje'],
    [/\s…/g, '…'],
  ],
  en: [
    [/\s*×\s*/g, ' times '],
    [/✓/g, 'the tick'],
    [/\s…/g, '…'],
  ],
};

export function forModel(text: string, lang: Lang): string {
  let s = text;
  const units = UNITS[lang];
  const names = Object.keys(units)
    .sort((a, b) => b.length - a.length)
    .join('|');
  // a unit stands alone: after a space or at the start, and before a space, a stop or the end
  const unit = new RegExp(`(^|[\\s(])(${names})([²³]?)(?=$|[\\s.,;:?!)])`, 'g');
  s = s.replace(unit, (_m, before: string, u: string, power: string) => {
    const word = units[u] as string;
    return `${before}${power ? `${POWER[lang][power]} ` : ''}${word}`;
  });
  for (const [re, to] of SIGNS[lang]) s = s.replace(re, to);
  // a word in capitals is spelled out letter by letter: "ZO gemeen" has to be "zo gemeen"
  s = s.replace(
    /(^|[^\p{L}])(\p{Lu}{2,})(?=$|[^\p{L}])/gu,
    (_m, a: string, b: string) => a + b.toLowerCase(),
  );
  s = s.replace(/\s+/g, ' ').trim();
  // a sentence that began with a unit begins with a capital again
  return s.replace(/(^|[.!?]\s)(\p{Ll})/gu, (_m, a: string, b: string) => a + b.toUpperCase());
}
