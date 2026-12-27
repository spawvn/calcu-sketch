/**
 * The lines of the language files that Stip reads out, as the pieces the recorded voice needs a sound file for:
 * the story, the play screen, the drawing pages, the menus, the tower, the homework and the map. `lines.ts`
 * makes the list for the voice from it, and a test lays it beside the sound files that are there
 * (tests/unit/voice-clips.test.ts), so that a line without a sound is found before a player finds it.
 */
import { type Lang, tableOf } from '../../src/i18n';
import { pieces, plain } from '../../src/i18n/clips';
import { type Boss, SAID_BY } from '../../src/i18n/said-by';
import { SAID_AS } from './said-as';

/** The keys whose lines are read out: what goes through src/app/talk.ts. Labels of buttons are not. */
export const SPOKEN = [
  /^(intro|eraser|ending|boss|page|play|prompt|tower|homework|map|voice|studio|joke)\./,
  /^journey\.(intro|hello)/,
  /^puppet\.say\./,
  /^workshop\.(done|hello|again|ready|tamed)$/,
  /^cover\.(hello|soon|yours|journey\.new)$/,
  /^pages\.(hello|empty|empty\.story)$/,
  /^back\.(hello|hello\.daily|daily\.trick|daily\.done|leftovers\.done|leftovers\.all|tower\.done|tower\.done\.zero)$/,
  /^club\.(hello|hello\.all|did)$/,
  /^group\.line/,
  /^place\.(hello|hello\.all|done|done\.last|sure|sure\.far)$/,
  // the line of the speech test on the grown-ups page
  /^parent\.about\.speech\.line$/,
];
const NEVER =
  /^(play\.(leave|next|hint|stars|back|scratch(\..*)?)|tower\.back|homework\.(title|note\..*|next)|map\.(pages|cover|next)|studio\.penOnly)$/;

/** Every key whose line Stip reads out. What a boss says himself is not in Stip's voice (`bossLines`). */
export const isSpoken = (key: string): boolean =>
  SPOKEN.some((r) => r.test(key)) && !NEVER.test(key) && !(key in SAID_BY);

/**
 * A slot that is filled with words from a short list, not with a number: every filling is its own line. An
 * empty list: the line is said around the word, as it is around a number.
 */
const WORDS: Record<string, (key: string, table: Record<string, string>) => string[]> = {
  place: (_key, table) =>
    Object.keys(table)
      .filter((k) => /^place\.\d+$/.test(k))
      .map((k) => table[k] as string),
  trick: (_key, table) =>
    Object.keys(table)
      .filter((k) => k.startsWith('trick.'))
      .map((k) => table[k] as string),
  // the name of a skill; one that is a question ends its own sentence, and has a line of its own for that
  what: (key, table) =>
    key.startsWith('place.sure')
      ? []
      : Object.keys(table)
          .filter((k) => k.startsWith('title.'))
          .map((k) => table[k] as string)
          .filter((title) => /[?!]$/.test(title) === (key === 'journey.intro.asks')),
};

export interface StoryPiece {
  text: string;
  /** The key of the line it is from. */
  from: string;
  /** The whole of a line that is always said the same way. */
  whole: boolean;
}

/** What the bosses say themselves, each to be recorded in his own voice. */
export const bossLines = (lang: Lang): { who: Boss; key: string; text: string }[] =>
  Object.entries(SAID_BY).map(([key, who]) => ({
    who,
    key,
    text: (tableOf(lang) as Record<string, string>)[key] as string,
  }));

/** Every piece, and the lines with a number that has not been written out for the voice: said in pieces. */
export function storyLines(lang: Lang): { pieces: StoryPiece[]; unsaid: string[] } {
  const table = tableOf(lang) as Record<string, string>;
  const out: StoryPiece[] = [];
  const unsaid: string[] = [];
  /** A line with numbers in it: its pieces without a number. */
  const cut = (text: string, from: string): void => {
    for (const piece of /\d/.test(text) ? pieces(text) : [text])
      out.push({ text: piece, from, whole: false });
  };
  for (const [key, text] of Object.entries(table)) {
    if (!isSpoken(key)) continue;
    const slots = [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1] as string))];
    if (slots.length === 0) {
      // always the same: said whole, when its numbers have been written out for the voice
      const p = plain(text);
      if (!/[\d*]/.test(p) || SAID_AS[lang][p]) out.push({ text: p, from: key, whole: true });
      else {
        unsaid.push(p);
        cut(p, key);
      }
      continue;
    }
    const numbers = (t: string): string => t.replace(/\{\w+\}/g, '0');
    const wordy = slots.filter((s) => WORDS[s]?.(key, table).length);
    if (wordy.length === 0) cut(numbers(text), key);
    for (const s of wordy)
      for (const word of WORDS[s]?.(key, table) ?? []) cut(numbers(text.replace(`{${s}}`, word)), key);
  }
  return { pieces: out, unsaid };
}
