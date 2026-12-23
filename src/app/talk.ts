/**
 * What the characters say. Every line is a caption first; the device voice reads it out when there is one
 * and the player has not turned it off. Nothing waits for the voice (docs/PLAN.md §5.3).
 */
import { signal } from '@preact/signals';
import { type Key, lang, type Params, t } from '../i18n';
import { speak, stopSpeaking } from '../platform/speech';
import { settings } from './services';

export interface Caption {
  text: string;
  /** Goes up with every new line, so the bubble can pop even when the words are the same. */
  n: number;
  who: 'stip' | 'boss';
}

export const caption = signal<Caption | null>(null);

let count = 0;
const saidOnPage = new Set<string>();

/** Lines already used on this page: Stip never repeats himself within a page. */
export function newPage(): void {
  saidOnPage.clear();
}

/** How long a line needs to be read, in milliseconds: used when nothing waits for the voice. */
export const readingMs = (text: string): number => 900 + text.length * 62;

/** Shows a line and reads it out. `quiet` shows it without the voice. Resolves when the voice is done. */
export function sayText(text: string, who: Caption['who'] = 'stip', quiet = false): Promise<void> {
  count++;
  caption.value = { text, n: count, who };
  stopSpeaking();
  const s = settings.peek();
  if (!s.voice || quiet) return Promise.resolve();
  return speak(text, {
    lang: lang.peek(),
    pitch: who === 'stip' ? 1.45 : 0.6,
    rate: (who === 'stip' ? 1.05 : 0.9) * s.voiceRate,
    voiceName: s.voiceName,
  }).catch(() => {});
}

/** Says a line from the text files. Returns the words. */
export function say(key: Key, params?: Params, who: Caption['who'] = 'stip', quiet = false): string {
  saidOnPage.add(key);
  const text = t(key, params);
  void sayText(text, who, quiet);
  return text;
}

/** Says a line and, in the same breath, a second one after it. Returns all the words. */
export function sayWith(key: Key, tail: Key, params?: Params): string {
  saidOnPage.add(key);
  const text = `${t(key, params)} ${t(tail)}`;
  void sayText(text);
  return text;
}

/** The first of these lines not yet said on this page. Says nothing, and returns null, when all have been. */
export function sayFresh(keys: readonly Key[], params?: Params, who: Caption['who'] = 'stip'): string | null {
  const key = keys.find((k) => !saidOnPage.has(k));
  return key ? say(key, params, who) : null;
}

export function hush(): void {
  stopSpeaking();
}

export function clearCaption(): void {
  caption.value = null;
  stopSpeaking();
}
