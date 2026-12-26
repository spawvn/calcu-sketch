/**
 * What every skill has to keep to, whatever it teaches: steps a typed number completes, sums written the
 * workbook way, numbers that land in a place its picture has, and every line said in both languages.
 * A test file of a line of skills calls `describeSkills` with its skills and its texts.
 */
import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/core/rng';
import { hasBox, same } from '../../src/core/skills/num';
import type { Exercise, Model, Say, Skill } from '../../src/core/skills/types';

export const SEEDS = 150;

export interface Made {
  skill: Skill;
  level: number;
  support: 'see' | 'bare';
  seed: number;
  /** For messages: `frac.of 3 see #17`. */
  at: string;
  ex: Exercise;
}

/** The exercise a skill makes for a level, a way of asking and a seed, as the game makes it. */
export const makeOf = (skill: Skill, level: number, support: 'see' | 'bare', seed: number): Exercise =>
  skill.make(level, support, createRng(`${skill.id}:${level}:${support}:${seed.toString(36)}`));

/** Every exercise the skills can make: every level, with and without the picture, many seeds. */
export function* everyExercise(skills: Iterable<Skill>, seeds = SEEDS): Generator<Made> {
  for (const skill of skills) {
    for (let level = 1; level <= skill.levels; level++) {
      for (const support of ['see', 'bare'] as const) {
        for (let seed = 0; seed < seeds; seed++) {
          yield {
            skill,
            level,
            support,
            seed,
            at: `${skill.id} ${level} ${support} #${seed}`,
            ex: makeOf(skill, level, support, seed),
          };
        }
      }
    }
  }
}

/** Every place of a picture a typed number can land in. */
export function slotsOf(model: Model | null): Set<string> {
  const out = new Set<string>();
  if (!model) return out;
  switch (model.type) {
    case 'strip':
      for (const b of model.bars) {
        if (!b.labelSlot) continue;
        if (b.label === 'fraction')
          out.add(`${b.labelSlot}.n`).add(`${b.labelSlot}.d`).add(`${b.labelSlot}.w`);
        else out.add(b.labelSlot);
      }
      for (const n of model.notes) if (n.slot) out.add(n.slot);
      break;
    case 'table':
      for (const col of model.cols) for (const c of col) if ('slot' in c) out.add(c.slot);
      for (const a of model.arrows) if (a.slot) out.add(a.slot);
      break;
    case 'line':
      for (const m of model.marks) {
        if (!m.slot) continue;
        if (m.frac) out.add(`${m.slot}.w`).add(`${m.slot}.n`).add(`${m.slot}.d`);
        else out.add(m.slot);
      }
      for (const j of model.jumps) if (j.slot) out.add(j.slot);
      break;
    case 'place':
      for (const r of model.rows) if (r.slot) out.add(r.slot);
      break;
    case 'written':
      if (model.digits === 0) out.add('a');
      for (let i = 0; i < model.digits; i++) out.add(`a${i}`);
      for (const l of model.lines) out.add(l.slot);
      for (const b of model.bites) out.add(b.slot);
      if (model.rest) out.add(model.rest);
      break;
    case 'grid':
      for (const l of model.lengths) if (l.slot) out.add(l.slot);
      for (const a of model.areas) if (a.slot) out.add(a.slot);
      break;
    case 'blocks':
      for (const e of model.edges) if (e.slot) out.add(e.slot);
      for (const n of model.notes) out.add(n.slot);
      break;
    case 'chart':
      for (const s of model.slots) if (s) out.add(s);
      if (model.mean?.slot) out.add(model.mean.slot);
      break;
    case 'clock':
      for (const part of [...model.faces, model.between]) {
        if (part?.slots.h) out.add(part.slots.h);
        if (part?.slots.m) out.add(part.slots.m);
      }
      break;
    case 'stairs':
      for (const v of model.values) if (v.slot) out.add(v.slot);
      if (model.arrow?.slot) out.add(model.arrow.slot);
      break;
    case 'tree':
      for (const line of model.lines) for (const it of line) if (it.slot) out.add(it.slot);
      break;
    case 'digits':
      if (model.first.slot) out.add(model.first.slot);
      out.add(model.rest);
      break;
    default:
      break;
  }
  return out;
}

/** The texts of the two languages: every key a skill says has to be in both. */
export interface Texts {
  nl: Record<string, string>;
  en: Record<string, string>;
}

export function describeSkills(name: string, skills: readonly Skill[], texts: Texts): void {
  describe(`${name}: every exercise`, () => {
    it('has steps a typed number completes, written the workbook way', () => {
      for (const { at, ex } of everyExercise(skills)) {
        expect(ex.steps.length, at).toBeGreaterThan(0);
        expect(ex.steps.length, at).toBeLessThanOrEqual(8);
        for (const st of ex.steps) {
          expect(Number.isFinite(st.expected) && st.expected >= 0, `${at} expects ${st.expected}`).toBe(true);
          // a decimal is exactly the number a player types for it
          expect(st.places, at).toBeLessThanOrEqual(3);
          expect(st.expected, `${at} is not exact`).toBe(Number(st.expected.toFixed(st.places)));
          expect(st.expected, `${at} is too long to type`).toBeLessThan(1e9);
          expect(st.tokens.length, at).toBeGreaterThan(0);
          expect(st.tokens.filter(hasBox).length, `${at} boxes`).toBeLessThanOrEqual(1);
          // the Dutch way: `:` for sharing, `×` for times, a comma in a decimal
          expect(st.tokens.join(' '), at).not.toMatch(/÷|\*|\/\/|\d\.\d{1,2}(?!\d)/);
          for (const sm of st.hint.steps) {
            expect(Number.isFinite(sm.expected) && sm.expected >= 0, `${at} small step`).toBe(true);
            expect(sm.tokens.length, at).toBeGreaterThan(0);
            expect(sm.tokens.join(' '), at).not.toMatch(/÷|\*|\d\.\d{1,2}(?!\d)/);
          }
          // the small sums of a hint lead to the answer itself
          const last = st.hint.steps.at(-1);
          if (last)
            expect(same(last.expected, st.expected), `${at}: the hint ends in ${last.expected}`).toBe(true);
          for (const sl of st.slips) expect(same(sl.typed, st.expected), `${at} slip`).toBe(false);
        }
      }
    });

    it('is the same for the same seed, and puts its numbers in places its picture has', () => {
      for (const { skill, level, support, seed, at, ex } of everyExercise(skills, 40)) {
        expect(makeOf(skill, level, support, seed), at).toEqual(ex);
        // survives being saved: nothing but plain data
        expect(JSON.parse(JSON.stringify(ex)), at).toEqual(ex);
        const slots = slotsOf(ex.model);
        const used = new Set<string>();
        for (const st of ex.steps) {
          if (!st.slot) continue;
          expect(ex.model, `${at}: a slot without a picture`).not.toBeNull();
          expect(slots.has(st.slot), `${at}: slot ${st.slot}`).toBe(true);
          expect(used.has(st.slot), `${at}: slot ${st.slot} twice`).toBe(false);
          used.add(st.slot);
        }
        // a level that says it has a picture has one when asked with it, and none when asked bare
        if (support === 'see' && skill.pictured(level)) expect(ex.model, `${at}: no picture`).not.toBeNull();
      }
    });

    it('does not ask the same sum every time', () => {
      for (const skill of skills) {
        for (let level = 1; level <= skill.levels; level++) {
          const seen = new Set<string>();
          for (let seed = 0; seed < 60; seed++)
            seen.add(
              JSON.stringify(makeOf(skill, level, 'bare', seed).steps.map((s) => [s.tokens, s.expected])),
            );
          expect(
            seen.size,
            `${skill.id} level ${level} makes ${seen.size} different sums`,
          ).toBeGreaterThanOrEqual(5);
        }
      }
    });

    it('never says "1 minutes": a count of one has a line of its own, or wording that fits every count', () => {
      const many = {
        nl: /^ (minuten|seconden|dagen|weken|maanden|jaren|stukken|stukjes|delen|helen|sommen|cijfers|nullen|stappen|sprongen)\b/,
        en: /^ (minutes|seconds|hours|days|weeks|months|years|pieces|parts|wholes|sums|digits|zeros|steps|jumps)\b/,
      };
      const wrong = new Set<string>();
      const check = (say: Say | null) => {
        for (const lang of ['nl', 'en'] as const) {
          const text = (say && texts[lang][say.key]) ?? '';
          for (const m of text.matchAll(/\{(\w+)\}/g))
            if (
              String(say?.params?.[m[1] as string]) === '1' &&
              many[lang].test(text.slice(m.index + m[0].length))
            )
              wrong.add(`${lang} ${say?.key}: ${text}`);
        }
      };
      for (const { ex } of everyExercise(skills, 150)) {
        check(ex.story);
        for (const st of ex.steps)
          for (const say of [st.ask, st.hint.say, ...st.slips.map((x) => x.say)]) check(say);
      }
      expect([...wrong]).toEqual([]);
    });

    it('says everything in both languages, with the same blanks filled', () => {
      const missing = new Set<string>();
      const check = (say: Say | null, at: string) => {
        if (!say) return;
        for (const table of [texts.nl, texts.en]) {
          const text = table[say.key];
          if (text === undefined) {
            missing.add(say.key);
            continue;
          }
          for (const m of text.matchAll(/\{(\w+)\}/g))
            expect(say.params?.[m[1] as string], `${at}: ${say.key} needs {${m[1]}}`).toBeDefined();
        }
        for (const value of Object.values(say.params ?? {}))
          if (typeof value === 'string' && value.startsWith('@'))
            for (const table of [texts.nl, texts.en])
              if (table[value.slice(1)] === undefined) missing.add(value.slice(1));
      };
      for (const { at, ex } of everyExercise(skills, 40)) {
        check(ex.story, at);
        const says: (Say | null)[] = [];
        if (ex.model?.type === 'table') says.push(ex.model.rows[0].label, ex.model.rows[1].label);
        if (ex.model?.type === 'chart') says.push(ex.model.title, ...ex.model.labels);
        if (ex.model?.type === 'clock') for (const f of ex.model.faces) says.push(f.caption);
        for (const s of says) check(s, at);
        for (const st of ex.steps) {
          check(st.ask, at);
          check(st.hint.say, at);
          for (const sl of st.slips) check(sl.say, at);
          for (const tk of [...st.tokens, ...st.hint.steps.flatMap((h) => h.tokens)])
            if (tk.startsWith('w:'))
              for (const table of [texts.nl, texts.en])
                if (table[tk.slice(2)] === undefined) missing.add(tk.slice(2));
        }
      }
      expect([...missing].sort()).toEqual([]);
    });
  });
}
