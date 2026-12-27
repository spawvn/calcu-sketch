/**
 * What the characters say. Every line is a caption first; a voice reads it out when there is one and the
 * player has not turned it off.
 *
 * There are two voices. Stip's own is recorded: it says the words of a line and leaves the numbers on the
 * page (src/i18n/clips.ts). The device's voice reads everything, numbers too, and is used where the recorded
 * one has no lines, or when it is picked on the grown-ups page.
 *
 * The voice is never cut off by the game itself (docs/PLAN.md §5.3). A line that follows another without
 * the player having done anything waits for the voice to finish (`inTurn`), and where the page moves on
 * after a line, it moves on when the voice is done (`voiceDone`). What the player does cuts in at once:
 * an answer, a tap, a new screen.
 */
import { signal } from '@preact/signals';
import { type Key, type Lang, lang, type Params, t } from '../i18n';
import { clipId, pieces, sentences } from '../i18n/clips';
import { type Boss, bossClipId, SAID_BY } from '../i18n/said-by';
import { spoken } from '../i18n/spoken';
import { longestMs, speak, stopSpeaking } from '../platform/speech';
import { clipMs, GAP_MS, hasClip, playClips, recorded, stopClips } from '../platform/voice';
import { type Settings, settings } from './services';

export interface Caption {
  text: string;
  /** Goes up with every new line, so the bubble can pop even when the words are the same. */
  n: number;
  who: 'stip' | Boss;
  /** Where a boss is while he speaks, in page units: the bubble hangs under this point. */
  at?: { x: number; y: number };
  /** True for a question, a hint or a correction: out of date as soon as another sum is on the page. */
  ofSum?: boolean;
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
  return read([{ text }], who, quiet);
}

/**
 * Reads out what a bubble beside a page shows, and leaves the caption alone: the drawing pages, the back of the
 * sketchbook and the other menus write their own bubbles. Each line is a part of its own, so that one that is
 * always the same is said whole whatever stands before it.
 */
export function readOut(lines: readonly string[]): void {
  void read(
    lines.map((text) => ({ text })),
    'stip',
    false,
  );
}

/**
 * Shows the question of a sum in the bubble and reads out its story with it: the story is on the page
 * already. Either may be empty.
 */
export function sayAs(shown: string, story: string, ask: string): string {
  count++;
  caption.value = { text: shown, n: count, who: 'stip', ofSum: true };
  const parts: Part[] = [];
  if (story) parts.push({ text: story, whole: true });
  if (ask) parts.push({ text: ask, ask: true });
  void read(parts, 'stip', false);
  return shown;
}

/** A part of what is read out. */
interface Part {
  text: string;
  /** A story: the recorded voice tells it whole or not at all. Half a story is no story. */
  whole?: boolean;
  /** The question of a sum. Where it is all numbers, the recorded voice asks for the sum in a few words of its own. */
  ask?: boolean;
}

/** True when Stip's recorded voice does the talking: nothing else was picked, and it has this language. */
export const ownVoice = (s: Settings = settings.peek(), l: Lang = lang.peek()): boolean =>
  s.voiceName === null && recorded(l);

/** How many ways the recorded voice has to ask for a sum: `voice.ask.1` and on, in the language files. */
const ASKS = 5;
let asked = 0;

/**
 * The sound files of a piece without a number. It nearly always has one of its own. Where a word was filled
 * in that the recordings do not know, the sentences around that word are still said: the longest runs of
 * sentences that do have a file.
 */
function clipsIn(piece: string, l: Lang): string[] {
  const own = clipId(piece);
  if (hasClip(l, own)) return [own];
  const all = sentences(piece);
  const ids: string[] = [];
  for (let from = 0; from < all.length; ) {
    let to = all.length;
    while (to > from && !hasClip(l, clipId(all.slice(from, to).join(' ')))) to--;
    if (to > from) ids.push(clipId(all.slice(from, to).join(' ')));
    from = Math.max(to, from + 1);
  }
  return ids;
}

/** The sound files of one part: the whole of it where it has its own, else its pieces without a number. */
function clipsOf(part: Part, l: Lang): string[] {
  const whole = clipId(part.text);
  if (hasClip(l, whole)) return [whole];
  const ids = part.whole ? [] : pieces(part.text).flatMap((piece) => clipsIn(piece, l));
  if (ids.length || !part.ask) return ids;
  const standIn = clipId(t(`voice.ask.${(asked++ % ASKS) + 1}` as Key, undefined, l));
  return hasClip(l, standIn) ? [standIn] : [];
}

/** A boss's line is said whole, in his own voice. Without a recording it is a caption: Stip never says it for him. */
function bossClips(who: Boss, text: string, l: Lang): string[] {
  const id = bossClipId(who, text);
  return hasClip(l, id) ? [id] : [];
}

/** The voice alone: reads this, at once or (inside `inTurn`) when the line before it is over. */
function read(parts: readonly Part[], who: Caption['who'], quiet: boolean): Promise<void> {
  const behind = waiting > 0;
  const s = settings.peek();
  const silent = !s.voice || quiet;
  // every new line overtakes one that was waiting its turn
  const mine = ++turn;
  if (!behind) stop();
  // A line without a voice changes the caption only. Said in turn, it leaves the voice to finish.
  if (silent) return Promise.resolve();
  const l = lang.peek();
  let start: () => Promise<unknown>;
  let ms: number;
  if (ownVoice(s, l)) {
    const ids = parts.flatMap((p) => (who === 'stip' ? clipsOf(p, l) : bossClips(who, p.text, l)));
    // nothing but numbers: the caption says it, and the voice keeps quiet
    if (ids.length === 0) return behind ? voice.then(() => {}) : Promise.resolve();
    start = () => playClips(l, ids).catch(() => {});
    // the sound itself, a breath between its pieces, and the time a file may take to arrive
    ms = ids.reduce((sum, id) => sum + clipMs(l, id) + GAP_MS, 0) + 3000;
  } else {
    const rate = (who === 'stip' ? 1.05 : 0.9) * s.voiceRate;
    // the voice gets words where the caption has signs: "156 gedeeld door 4" for "156 : 4"
    const words = spoken(parts.map((p) => p.text).join(' '), l);
    start = () =>
      speak(words, {
        lang: l,
        pitch: who === 'stip' ? 1.45 : 0.6,
        rate,
        voiceName: s.voiceName,
      }).catch(() => {});
    ms = longestMs(words, rate);
  }
  voiceUntil = Math.max(performance.now(), behind ? voiceUntil : 0) + ms;
  // at once where it cuts in: the first line of all must be said inside the tap that allowed the voice
  const said = behind ? voice.then(() => (mine === turn ? start() : undefined)) : start();
  voice = said;
  return said.then(() => {});
}

/** Stops the voice, and with it the wait for it. */
function stop(): void {
  stopSpeaking();
  stopClips();
  voice = Promise.resolve();
  voiceUntil = 0;
}

/**
 * Says a line where a boss may be the one who says it: then his bubble is on the page, under the point `at`, and
 * not beside Stip. Returns the words.
 */
export function sayFrom(key: Key, at: { x: number; y: number }): string {
  const who = SAID_BY[key];
  if (!who) return say(key);
  const text = say(key, undefined, who);
  if (caption.value) caption.value = { ...caption.value, at };
  return text;
}

/** The lines that are about the one sum on the page. */
const OF_SUM = /^(prompt|play\.(wrong|hint))\./;

/** Says a line from the text files. Returns the words. */
export function say(key: Key, params?: Params, who: Caption['who'] = 'stip', quiet = false): string {
  saidOnPage.add(key);
  const text = t(key, params);
  const ask = key.startsWith('prompt.');
  count++;
  caption.value = { text, n: count, who, ofSum: OF_SUM.test(key) };
  // the lines that put a sum on the page are questions to the player
  void read([{ text, ask }], who, quiet);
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
  const ofSum = OF_SUM.test(key) || !!now?.ofSum;
  const text = now ? `${now.text} ${tail}` : tail;
  count++;
  caption.value = { text, n: count, who, ofSum };
  void read([{ text: tail }], who, false);
  return text;
}

/**
 * Asks for a sum that comes without a line of its own, in a few words without a number, so that the bubble does
 * not go on asking for the sum before it.
 */
export function askPlainly(quiet = false): string {
  return say(`voice.ask.${(asked++ % ASKS) + 1}` as Key, undefined, 'stip', quiet);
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
