/**
 * Prints exercises of the skills as plain text, for reading them over: the story, the picture in short, and
 * every step with its question, its sum, its answer, its hint and the slips it names.
 *
 *   npx vite-node scripts/dump-skills.ts <skill id or its start> [seeds] [nl|en]
 *
 * `frac` prints every fractions skill, `pct.of` one skill. Three seeds for each level and support by default.
 */
import { createRng } from '../src/core/rng';
import { fmt } from '../src/core/skills/num';
import { SKILLS } from '../src/core/skills/registry';
import type { Exercise, Model } from '../src/core/skills/types';
import { type Lang, tSay } from '../src/i18n';

const [only = '', seedsArg = '3', langArg = 'nl'] = process.argv.slice(2);
const seeds = Math.max(1, Number(seedsArg) || 3);
const lang = (langArg === 'en' ? 'en' : 'nl') as Lang;

const word = (key: string): string => tSay({ key }, lang);
const token = (tk: string): string => {
  if (tk.startsWith('w:')) return word(tk.slice(2));
  if (tk.startsWith('f:')) return tk.slice(2).replace('&', ' ');
  return tk;
};
const sum = (tokens: readonly string[]): string => tokens.map(token).join(' ');

function picture(m: Model | null): string {
  if (!m) return 'no picture';
  const json = JSON.stringify(m, (_k, v) =>
    v && typeof v === 'object' && 'key' in v && typeof v.key === 'string' ? tSay(v, lang) : v,
  );
  return `${m.type} ${json.length > 700 ? `${json.slice(0, 700)}…` : json}`;
}

function print(id: string, level: number, support: 'see' | 'bare', seed: number, ex: Exercise): void {
  console.log(`\n### ${id}  level ${level}  ${support}  seed ${seed}`);
  console.log(`story:   ${ex.story ? tSay(ex.story, lang) : '(none)'}`);
  console.log(`picture: ${picture(ex.model)}`);
  ex.steps.forEach((s, i) => {
    console.log(`  step ${i + 1}: ${s.ask ? tSay(s.ask, lang) : '(no question)'}`);
    console.log(
      `     sum:    ${sum(s.tokens)}    answer: ${fmt(s.expected, s.places)}    slot: ${s.slot ?? '-'}`,
    );
    const hint = s.hint.say ? tSay(s.hint.say, lang) : '(no line)';
    const small = s.hint.steps.map((h) => `${sum(h.tokens)} → ${fmt(h.expected)}`).join(' ; ');
    console.log(`     hint:   ${hint}${small ? `   [${small}]` : ''}`);
    for (const slip of s.slips) console.log(`     slip:   ${fmt(slip.typed)} → ${tSay(slip.say, lang)}`);
  });
}

for (const [id, skill] of SKILLS) {
  if (!id.startsWith(only)) continue;
  for (let level = 1; level <= skill.levels; level++) {
    const supports: ('see' | 'bare')[] = skill.pictured(level) ? ['see', 'bare'] : ['bare'];
    for (const support of supports)
      for (let seed = 1; seed <= seeds; seed++)
        print(
          id,
          level,
          support,
          seed,
          skill.make(level, support, createRng(`dump:${id}:${level}:${support}:${seed}`)),
        );
  }
}
