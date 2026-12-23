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

export function sayText(text: string, who: Caption['who'] = 'stip'): void {
  count++;
  caption.value = { text, n: count, who };
  stopSpeaking();
  const s = settings.peek();
  if (!s.voice) return;
  void speak(text, {
    lang: lang.peek(),
    pitch: who === 'stip' ? 1.45 : 0.6,
    rate: who === 'stip' ? 1.05 : 0.9,
    voiceName: s.voiceName,
  }).catch(() => {});
}

/** Says a line from the text files. */
export function say(key: Key, params?: Params, who: Caption['who'] = 'stip'): void {
  saidOnPage.add(key);
  sayText(t(key, params), who);
}

/** The first of these lines that has not been said on this page yet; the last one when all have. */
export function sayFresh(keys: readonly Key[], params?: Params, who: Caption['who'] = 'stip'): void {
  const key = keys.find((k) => !saidOnPage.has(k)) ?? keys[keys.length - 1];
  if (key) say(key, params, who);
}

export function hush(): void {
  stopSpeaking();
}

export function clearCaption(): void {
  caption.value = null;
  stopSpeaking();
}
