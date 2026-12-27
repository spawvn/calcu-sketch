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
import { type Lang, tSay } from '../../src/i18n';
import { clipId, pieces, plain } from '../../src/i18n/clips';
import { type Boss, bossClipId } from '../../src/i18n/said-by';
import { spoken } from '../../src/i18n/spoken';
import { forModel } from './for-model';
import { SAID_AS } from './said-as';
import { bossLines, SPOKEN, storyLines } from './story-lines';

const [langArg = 'nl', out = '', seedsArg = '40'] = process.argv.slice(2);
const lang = (langArg === 'en' ? 'en' : 'nl') as Lang;
const seeds = Math.max(1, Number(seedsArg) || 40);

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
  /** A boss who says it himself: made with his voice (`bosses/<who>.wav`), not with Stip's. */
  who?: Boss;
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

/** A line with numbers in it: its pieces without a number. */
function cut(text: string, from: string): void {
  if (!/\d/.test(text)) add(text, from, false);
  else for (const piece of pieces(text)) add(piece, from, false);
}

// ---- the lines of the story, the play screen, the menus, the tower, the homework and the map
const story = storyLines(lang);
for (const p of story.pieces) add(p.text, p.from, p.whole);
for (const line of story.unsaid) unsaid.set(line, (unsaid.get(line) ?? 0) + 1);

// ---- what the bosses say themselves
for (const { who, key, text } of bossLines(lang)) {
  const id = bossClipId(who, text);
  if (found.has(id)) throw new Error(`two pieces share the name ${id}: ${key}`);
  found.set(id, { id, text, say: forModel(spoken(text, lang), lang), from: key, n: 1, whole: true, who });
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
