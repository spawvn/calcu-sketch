/** All user-facing text goes through t(). One file per language, typed keys. */
import { signal } from '@preact/signals';
import { en, type Key } from './en';
import { nl } from './nl';

export type Lang = 'nl' | 'en';
export type { Key };

const tables: Record<Lang, Record<Key, string>> = { nl, en };

/** The language everything follows: text, spoken numbers, voice. Chosen at first launch. */
export const lang = signal<Lang>('nl');

export type Params = Record<string, string | number>;

/** Fills `{name}` slots in a line of text. */
export function fill(text: string, params?: Params): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
}

/** The text for a key in the current language (or the one given). */
export function t(key: Key, params?: Params, l: Lang = lang.value): string {
  return fill(tables[l][key], params);
}

/**
 * For text that is shown: a sum is not broken in the middle. "156 : 4" and "6 × 14" stay on one line, and an
 * answer stays with its equals sign. Only between numbers, so the colon of an ordinary sentence is left
 * alone. What the voice reads keeps its ordinary spaces.
 */
export const keepSums = (text: string): string =>
  text.replace(/(\d) ([×:]) (?=[\d?])/g, '$1\u00a0$2\u00a0').replace(/ = (?=[\d?])/g, ' =\u00a0');

export const allKeys = (): Key[] => Object.keys(en) as Key[];
export const tableOf = (l: Lang): Record<Key, string> => tables[l];
