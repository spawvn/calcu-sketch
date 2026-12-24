/**
 * What the characters say. Every line is a caption first; the device voice reads it out when there is one
 * and the player has not turned it off.
 *
 * The voice is never cut off by the game itself (docs/PLAN.md §5.3). A line that follows another without
 * the player having done anything waits for the voice to finish (`inTurn`), and where the page moves on
 * after a line, it moves on when the voice is done (`voiceDone`). What the player does cuts in at once:
 * an answer, a tap, a new screen.
 */
import { signal } from '@preact/signals';
import { type Key, lang, type Params, t } from '../i18n';
import { spoken } from '../i18n/spoken';
import { longestMs, speak, stopSpeaking } from '../platform/speech';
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

/** How long a line needs to be read, in milliseconds. The voice can need longer: see `voiceDone`. */
export const readingMs = (text: string): number => 900 + text.length * 62;

/** Over when the voice has said the line it is on, and the one that waits behind it. */
let voice: Promise<unknown> = Promise.resolve();
/** Goes up with every line and every hush: a line that waited and was overtaken is not read. */
let turn = 0;
/** When the voice is over at the latest, on the clock of `performance.now()`. */
let voiceUntil = 0;
/** Above zero while lines are said that take their turn behind the voice. */
let waiting = 0;

/**
 * Lines said inside `fn` take their turn: the caption changes at once, and the voice first finishes the
 * line it is on. For what the game says of its own accord, such as the question of the next sum behind
 * "Well done!". Only the last line said this way waits: one that is overtaken is not read out.
 */
export function inTurn<T>(fn: () => T): T {
  waiting++;
  try {
    return fn();
  } finally {
    waiting--;
  }
}

/** Resolves when the voice has nothing more to say. At once when it is silent, or switched off. */
export function voiceDone(): Promise<void> {
  return voice.then(() => {});
}

/** The longest the voice can still need, in milliseconds: for a wait that must end even when the voice never says so. */
export function voiceLeftMs(): number {
  return Math.max(0, voiceUntil - performance.now());
}

/** Shows a line and reads it out. `quiet` shows it without the voice. Resolves when the voice is done. */
export function sayText(text: string, who: Caption['who'] = 'stip', quiet = false): Promise<void> {
  count++;
  caption.value = { text, n: count, who };
  return read(text, who, quiet);
}

/** Shows one thing and reads out another: a short question in the bubble, the whole story of the sum by voice. */
export function sayAs(shown: string, spoken: string): string {
  count++;
  caption.value = { text: shown, n: count, who: 'stip' };
  void read(spoken, 'stip', false);
  return shown;
}

/** The voice alone: reads this, at once or (inside `inTurn`) when the line before it is over. */
function read(text: string, who: Caption['who'], quiet: boolean): Promise<void> {
  const behind = waiting > 0;
  const s = settings.peek();
  const silent = !s.voice || quiet;
  // every new line overtakes one that was waiting its turn
  const mine = ++turn;
  if (!behind) stop();
  // A line without a voice changes the caption only. Said in turn, it leaves the voice to finish.
  if (silent) return Promise.resolve();
  const rate = (who === 'stip' ? 1.05 : 0.9) * s.voiceRate;
  // the voice gets words where the caption has signs: "156 gedeeld door 4" for "156 : 4"
  const words = spoken(text, lang.peek());
  const start = (): Promise<unknown> =>
    speak(words, {
      lang: lang.peek(),
      pitch: who === 'stip' ? 1.45 : 0.6,
      rate,
      voiceName: s.voiceName,
    }).catch(() => {});
  voiceUntil = Math.max(performance.now(), behind ? voiceUntil : 0) + longestMs(words, rate);
  // at once where it cuts in: the first line of all must be said inside the tap that allowed the voice
  const said = behind ? voice.then(() => (mine === turn ? start() : undefined)) : start();
  voice = said;
  return said.then(() => {});
}

/** Stops the voice, and with it the wait for it. */
function stop(): void {
  stopSpeaking();
  voice = Promise.resolve();
  voiceUntil = 0;
}

/** Says a line from the text files. Returns the words. */
export function say(key: Key, params?: Params, who: Caption['who'] = 'stip', quiet = false): string {
  saidOnPage.add(key);
  const text = t(key, params);
  void sayText(text, who, quiet);
  return text;
}

/**
 * Adds a sentence to the line that is showing, and reads out only what was added: the rest was read already.
 * Returns all the words that are showing now.
 */
export function addToLine(key: Key, params?: Params): string {
  const tail = t(key, params);
  const now = caption.peek();
  const who = now?.who ?? 'stip';
  const text = now ? `${now.text} ${tail}` : tail;
  count++;
  caption.value = { text, n: count, who };
  void read(tail, who, false);
  return text;
}

/** The first of these lines not yet said on this page. Says nothing, and returns null, when all have been. */
export function sayFresh(keys: readonly Key[], params?: Params, who: Caption['who'] = 'stip'): string | null {
  const key = keys.find((k) => !saidOnPage.has(k));
  return key ? say(key, params, who) : null;
}

/** Stops the voice, and drops a line that was waiting its turn: the player has moved on. */
export function hush(): void {
  turn++;
  stop();
}

export function clearCaption(): void {
  caption.value = null;
  hush();
}
