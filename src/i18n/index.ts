/** All user-facing text goes through t(). One file per language, typed keys. */
import { signal } from '@preact/signals';
import { fmt } from '../core/skills/num';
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

/**
 * What the game runs on, for the lines that name it. Set once, at the start: an iPad, unless it is told that this
 * is an Android tablet. Some lines are different altogether there: they have a twin whose key ends in `.android`.
 */
let android = false;
export function onAndroid(v: boolean): void {
  android = v;
}

/** The text for a key in the current language (or the one given). */
export function t(key: Key, params?: Params, l: Lang = lang.value): string {
  const table: Record<string, string> = tables[l];
  const twin = android ? table[`${key}.android`] : undefined;
  return fill(twin ?? tables[l][key], { device: android ? 'tablet' : 'iPad', ...params });
}

/**
 * For text that is shown: a sum is not broken in the middle. "156 : 4" and "6 × 14" stay on one line, and an
 * answer stays with its equals sign. Only between numbers, so the colon of an ordinary sentence is left
 * alone. What the voice reads keeps its ordinary spaces.
 */
export const keepSums = (text: string): string =>
  text.replace(/(\d) ([×:]) (?=[\d?])/g, '$1\u00a0$2\u00a0').replace(/ = (?=[\d?])/g, ' =\u00a0');

/**
 * A line as the maths core hands it over (a key with its numbers and words, src/core/skills): a number is
 * written the way the workbooks write it, and a word that starts with `@` is itself a line of these files.
 */
export function tSay(say: { key: string; params?: Params }, l: Lang = lang.value): string {
  const table = tables[l] as Record<string, string>;
  const text = table[say.key];
  if (text === undefined) return say.key;
  const params: Params = {};
  for (const [k, v] of Object.entries(say.params ?? {}))
    params[k] = typeof v === 'number' ? fmt(v) : v.startsWith('@') ? (table[v.slice(1)] ?? v.slice(1)) : v;
  return fill(text, params);
}

export const allKeys = (): Key[] => Object.keys(en) as Key[];
export const tableOf = (l: Lang): Record<Key, string> => tables[l];
