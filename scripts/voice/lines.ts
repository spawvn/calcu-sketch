/**
 * Lists every piece of text the recorded voice can say, for one language: the input of the script that
 * makes the sound files (docs/VOICE.md).
 *
 *   npx vite-node scripts/voice/lines.ts <nl|en> <out.json> [seeds]
 *
 * A line the game always says the same way is one piece, whole. A line with numbers that change is cut into
 * its sentences, and the sentences without a number are the pieces (src/i18n/clips.ts). The lines of the
 * journeys are found by making exercises of every skill, level and kind of support, with many seeds.
 */
import { writeFileSync } from 'node:fs';
import { createRng } from '../../src/core/rng';
import { SKILLS } from '../../src/core/skills/registry';
import type { Say } from '../../src/core/skills/types';
import { type Lang, tableOf, tSay } from '../../src/i18n';
import { clipId, pieces, plain } from '../../src/i18n/clips';
import { spoken } from '../../src/i18n/spoken';
import { forModel } from './for-model';
import { SAID_AS } from './said-as';

const [langArg = 'nl', out = '', seedsArg = '40'] = process.argv.slice(2);
const lang = (langArg === 'en' ? 'en' : 'nl') as Lang;
const seeds = Math.max(1, Number(seedsArg) || 40);
const table = tableOf(lang) as Record<string, string>;

/** The keys whose lines are read out: what goes through src/app/talk.ts. Labels of buttons are not. */
const SPOKEN = [
  /^(intro|eraser|ending|boss|page|play|prompt|tower|homework|map|voice)\./,
  /^journey\.intro/,
  /^workshop\.done$/,
  // the line of the speech test on the grown-ups page
  /^parent\.about\.speech\.line$/,
];
const NEVER =
  /^(play\.(leave|next|hint|stars|back|scratch(\..*)?)|tower\.back|homework\.(title|note\..*|next)|map\.(pages|cover|next))$/;

/** A slot that is filled with words from a short list, not with a number: every filling is its own line. */
const WORDS: Record<string, (key: string) => string[]> = {
  place: () =>
    Object.keys(table)
      .filter((k) => /^place\.\d+$/.test(k))
      .map((k) => table[k] as string),
  // the name of a skill; one that is a question ends its own sentence, and has a line of its own for that
  what: (key) =>
    Object.keys(table)
      .filter((k) => k.startsWith('title.'))
      .map((k) => table[k] as string)
      .filter((title) => /[?!]$/.test(title) === (key === 'journey.intro.asks')),
};

interface Piece {
  id: string;
  /** As the game shows it. */
  text: string;
  /** As the voice is asked to say it: signs as words, and numbers written out where a line has them. */
  say: string;
  /** Where it comes from, for reading the list over. */
  from: string;
  /** How many of the lines looked at had it. */
  n: number;
  /** The whole of a line that is always said the same way. */
  whole: boolean;
}

const found = new Map<string, Piece>();
const unsaid = new Map<string, number>();

function add(text: string, from: string, whole: boolean): void {
  const p = plain(text);
  const id = clipId(p);
  const had = found.get(id);
  if (had) {
    if (had.text !== p) throw new Error(`two pieces share the name ${id}: "${had.text}" and "${p}"`);
    had.n++;
    had.whole ||= whole;
    return;
  }
  const say = SAID_AS[lang][p] ?? forModel(spoken(p, lang), lang);
  found.set(id, { id, text: p, say, from, n: 1, whole });
}

/** A line that is always the same: said whole, when its numbers have been written out for the voice. */
function fixed(text: string, from: string): void {
  const p = plain(text);
  if (!/[\d*]/.test(p) || SAID_AS[lang][p]) add(p, from, true);
  else {
    unsaid.set(p, (unsaid.get(p) ?? 0) + 1);
    for (const piece of pieces(p)) add(piece, from, false);
  }
}

/** A line with numbers in it: its pieces without a number. */
function cut(text: string, from: string): void {
  if (!/\d/.test(text)) add(text, from, false);
  else for (const piece of pieces(text)) add(piece, from, false);
}

// ---- the lines of the story, the play screen, the tower, the homework and the map
for (const [key, text] of Object.entries(table)) {
  if (!SPOKEN.some((r) => r.test(key)) || NEVER.test(key)) continue;
  const slots = [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1] as string))];
  if (slots.length === 0) {
    fixed(text, key);
    continue;
  }
  const wordy = slots.filter((s) => s in WORDS);
  const numbers = (t: string): string => t.replace(/\{\w+\}/g, '0');
  if (wordy.length === 0) cut(numbers(text), key);
  else
    for (const s of wordy)
      for (const word of (WORDS[s] as (k: string) => string[])(key))
        cut(numbers(text.replace(`{${s}}`, word)), key);
}

// ---- the lines of the journeys: every skill, level and kind of support, many times over
const line = (say: Say | null | undefined, from: string): void => {
  if (say) cut(tSay(say, lang), from);
};
for (const [id, skill] of SKILLS) {
  for (let level = 1; level <= skill.levels; level++) {
    const supports: ('see' | 'bare')[] = skill.pictured(level) ? ['see', 'bare'] : ['bare'];
    for (const support of supports)
      for (let seed = 1; seed <= seeds; seed++) {
        const ex = skill.make(level, support, createRng(`voice:${id}:${level}:${support}:${seed}`));
        // a story is told whole or not at all: half a story is no story
        if (ex.story && !/\d/.test(tSay(ex.story, lang))) add(tSay(ex.story, lang), id, false);
        for (const step of ex.steps) {
          line(step.ask, id);
          line(step.hint.say, id);
          for (const slip of step.slips) line(slip.say, id);
        }
      }
  }
}

/** The lines of the story and the play screen come first: they are what every player hears. */
const core = (p: Piece): boolean => SPOKEN.some((r) => r.test(p.from));
const list = [...found.values()].sort(
  (a, b) => Number(core(b)) - Number(core(a)) || a.from.localeCompare(b.from) || b.n - a.n,
);
const chars = list.reduce((sum, p) => sum + p.say.length, 0);
const once = list.filter((p) => p.n === 1 && !p.whole && !core(p)).length;
console.log(
  `${lang}: ${list.length} pieces, ${chars} characters, about ${Math.round(chars / 12 / 60)} minutes`,
);
console.log(`  story and play screen: ${list.filter(core).length} pieces`);
console.log(
  `  whole lines: ${list.filter((p) => p.whole).length}; journey pieces seen once in ${seeds} seeds: ${once}`,
);
console.log(`  lines with a number that is always the same, said in pieces: ${unsaid.size}`);
if (out) {
  const pieces = list.map((p) => ({ ...p, core: core(p) }));
  writeFileSync(out, `${JSON.stringify({ lang, seeds, pieces, unsaid: [...unsaid.keys()] }, null, 1)}\n`);
  console.log(`  written to ${out}`);
}
