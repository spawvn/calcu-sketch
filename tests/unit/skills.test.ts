import { describe, expect, it, vi } from 'vitest';
import { newLearner } from '../../src/core/learner';
import { pageDef } from '../../src/core/pages';
import { createRng } from '../../src/core/rng';
import { fmt, gcd, hasBox, readFrac, round, same } from '../../src/core/skills/num';
import { exerciseOf, readSkillItem, SKILLS, skillItem, skillOf } from '../../src/core/skills/registry';
import {
  firstRungOf,
  isSecureAt,
  lastRungOf,
  newSkillState,
  recordSkill,
  rungsOf,
} from '../../src/core/skills/state';
import type { Exercise, Model } from '../../src/core/skills/types';
import { en } from '../../src/i18n/en';
import { nl } from '../../src/i18n/nl';
import { eventsOf, finish, hint, open, right, view, wrong } from '../sim/drive';

vi.setConfig({ testTimeout: 60_000 });

const SEEDS = 150;

/** Every exercise a skill can make at its levels: both ways of asking, many seeds. */
function* everyExercise(): Generator<{ id: string; level: number; item: string; ex: Exercise }> {
  for (const skill of SKILLS.values()) {
    for (let level = 1; level <= skill.levels; level++) {
      for (const support of ['see', 'bare'] as const) {
        for (let seed = 0; seed < SEEDS; seed++) {
          const item = skillItem(skill.id, level, support, seed);
          yield { id: skill.id, level, item, ex: exerciseOf(item) };
        }
      }
    }
  }
}

/** Every slot a picture has: where a typed number can appear. */
function slotsOf(model: Model | null): Set<string> | null {
  if (!model) return null;
  const out = new Set<string>();
  switch (model.type) {
    case 'strip':
      out.add('top').add('bottom').add('sum');
      for (const b of model.bars) if (b.labelSlot) out.add(b.labelSlot);
      if (model.scale?.partSlots) out.add('p');
      break;
    case 'table':
      for (const col of model.cols) for (const c of col) if ('slot' in c) out.add(c.slot);
      for (const a of model.arrows) if (a.slot) out.add(a.slot);
      break;
    case 'line':
      for (const m of model.marks) if (m.slot) out.add(m.slot);
      for (const j of model.jumps) if (j.slot) out.add(j.slot);
      break;
    case 'place':
      for (const r of model.rows) if (r.slot) out.add(r.slot);
      break;
    case 'written':
      out.add('a');
      for (let i = 0; i < model.width; i++) out.add(`a${i}`).add(`c${i}`);
      for (const l of model.lines) out.add(l.slot);
      break;
    case 'grid':
      for (const l of model.lengths) if (l.slot) out.add(l.slot);
      out.add('area').add('around');
      break;
    case 'chart':
      for (const s of model.slots) if (s) out.add(s);
      break;
    default:
      out.add('answer');
  }
  return out;
}

describe('numbers the workbook way', () => {
  it('writes a comma for decimals and sets thousands apart from five digits on', () => {
    expect(fmt(3.75)).toBe('3,75');
    expect(fmt(2500)).toBe('2500');
    expect(fmt(12500)).toBe('12.500');
    expect(fmt(1250000)).toBe('1.250.000');
    expect(fmt(7.2, 2)).toBe('7,20');
    expect(fmt(0.125)).toBe('0,125');
  });

  it('keeps decimals exact when they are built from whole numbers', () => {
    expect(round(0.1 + 0.2, 1)).toBe(0.3);
    expect(same(round(1.005 * 3, 2), 3.02) || same(round(1.005 * 3, 2), 3.01)).toBe(true);
    expect(gcd(12, 18)).toBe(6);
  });

  it('reads fraction tokens', () => {
    expect(readFrac('f:3/4')).toEqual({ whole: null, n: '3', d: '4' });
    expect(readFrac('f:2&1/4')).toEqual({ whole: '2', n: '1', d: '4' });
    expect(readFrac('f:?/8')).toEqual({ whole: null, n: '?', d: '8' });
    expect(readFrac('12')).toBeNull();
    expect(hasBox('f:_/?')).toBe(true);
    expect(hasBox('f:3/4')).toBe(false);
  });
});

describe('every exercise of every skill', () => {
  it('has steps a number can complete, written the workbook way', () => {
    for (const { item, ex } of everyExercise()) {
      expect(ex.steps.length, item).toBeGreaterThan(0);
      for (const st of ex.steps) {
        expect(Number.isFinite(st.expected) && st.expected >= 0, `${item} expects ${st.expected}`).toBe(true);
        // a decimal is exactly the number a player types for it
        expect(st.expected, item).toBe(Number(st.expected.toFixed(st.places)));
        expect(st.places, item).toBeLessThanOrEqual(3);
        expect(st.tokens.length, item).toBeGreaterThan(0);
        expect(st.tokens.filter(hasBox).length, `${item} boxes`).toBeLessThanOrEqual(1);
        expect(st.tokens.join(' '), item).not.toMatch(/÷|\*|\d\.\d\d?\b(?!\d{3})/);
        for (const sm of st.hint.steps) {
          expect(Number.isFinite(sm.expected) && sm.expected >= 0, `${item} small step`).toBe(true);
          expect(sm.tokens.length, item).toBeGreaterThan(0);
        }
        for (const sl of st.slips) expect(same(sl.typed, st.expected), `${item} slip`).toBe(false);
      }
    }
  });

  it('is the same exercise for the same item, and puts its numbers in slots the picture has', () => {
    for (const { item, ex } of everyExercise()) {
      const ref = readSkillItem(item);
      expect(ref, item).not.toBeNull();
      const skill = skillOf(ref?.skill ?? '');
      const again = skill.make(
        ref?.level ?? 1,
        ref?.support ?? 'bare',
        createRng(`${ref?.skill}:${ref?.level}:${ref?.support}:${ref?.seed}`),
      );
      expect(again, item).toEqual(ex);
      const slots = slotsOf(ex.model);
      for (const st of ex.steps)
        if (st.slot && slots) expect(slots.has(st.slot), `${item} slot ${st.slot}`).toBe(true);
    }
  });

  it('says everything in both languages, with the same blanks filled', () => {
    const missing = new Set<string>();
    const check = (say: { key: string; params?: Record<string, string | number> } | null, item: string) => {
      if (!say) return;
      for (const table of [nl, en] as Record<string, string>[]) {
        const text = table[say.key];
        if (text === undefined) {
          missing.add(say.key);
          continue;
        }
        for (const m of text.matchAll(/\{(\w+)\}/g))
          expect(say.params?.[m[1] as string], `${item}: ${say.key} needs {${m[1]}}`).toBeDefined();
      }
      for (const value of Object.values(say.params ?? {}))
        if (typeof value === 'string' && value.startsWith('@')) {
          if ((nl as Record<string, string>)[value.slice(1)] === undefined) missing.add(value.slice(1));
          if ((en as Record<string, string>)[value.slice(1)] === undefined) missing.add(value.slice(1));
        }
    };
    for (const { item, ex } of everyExercise()) {
      check(ex.story, item);
      for (const st of ex.steps) {
        check(st.ask, item);
        check(st.hint.say, item);
        for (const sl of st.slips) check(sl.say, item);
        for (const tk of st.tokens)
          if (tk.startsWith('w:') && (nl as Record<string, string>)[tk.slice(2)] === undefined)
            missing.add(tk.slice(2));
      }
    }
    expect([...missing].sort()).toEqual([]);
  });
});

describe('fractions', () => {
  it('names a fraction by its pieces: the bottom number first, then the top', () => {
    for (let seed = 0; seed < SEEDS; seed++) {
      for (const level of [1, 2, 3]) {
        const ex = exerciseOf(skillItem('frac.name', level, 'bare', seed));
        const model = ex.model;
        expect(model?.type).toBe('strip');
        if (model?.type !== 'strip') continue;
        const [b] = model.bars;
        expect(ex.steps.map((s) => s.expected)).toEqual([b?.parts, b?.marked]);
        expect(b && b.marked >= 1 && b.marked < b.parts).toBe(true);
      }
    }
  });

  it('takes a fraction of an amount: one piece first, then that many pieces', () => {
    for (let seed = 0; seed < SEEDS; seed++) {
      for (const level of [1, 2, 3, 4]) {
        const see = exerciseOf(skillItem('frac.of', level, 'see', seed));
        const model = see.model;
        if (model?.type !== 'strip' || !model.scale) throw new Error('a fraction of an amount has its strip');
        const [b] = model.bars;
        const n = b?.marked ?? 0;
        const d = b?.parts ?? 1;
        const { whole, places } = model.scale;
        expect(see.steps[0]?.expected, `level ${level} seed ${seed}`).toBe(round(whole / d, places));
        expect(see.steps.at(-1)?.expected, `level ${level} seed ${seed}`).toBe(
          round((whole / d) * n, places),
        );
        expect(see.steps).toHaveLength(n === 1 ? 1 : 2);
        if (level === 4) expect(places).toBe(2);

        // without the picture: one box, and the picture's own two sums as the hint
        const bare = exerciseOf(skillItem('frac.of', level, 'bare', seed));
        expect(bare.model).toBeNull();
        expect(bare.steps).toHaveLength(1);
        const [st] = bare.steps;
        const f = readFrac(st?.tokens[0] ?? '');
        const amount = Number((st?.tokens.at(-1) ?? '').replace('.', '').replace(',', '.'));
        const answer = round((amount / Number(f?.d)) * Number(f?.n), st?.places ?? 0);
        expect(st?.expected, `bare level ${level} seed ${seed}: ${st?.tokens.join(' ')}`).toBe(answer);
        expect(st?.hint.steps.at(-1)?.expected).toBe(answer);
        expect(st?.hint.steps).toHaveLength(Number(f?.n) === 1 ? 1 : 2);
      }
    }
  });
});

describe("a skill's ladder", () => {
  const of = skillOf('frac.of');

  it('has every level with its picture first, then bare', () => {
    expect(rungsOf(of).slice(0, 4)).toEqual([
      { level: 1, support: 'see' },
      { level: 1, support: 'bare' },
      { level: 2, support: 'see' },
      { level: 2, support: 'bare' },
    ]);
    expect(firstRungOf(of, 3)).toBe(4);
    expect(lastRungOf(of, 3)).toBe(5);
    expect(rungsOf(skillOf('frac.name'))).toHaveLength(3);
  });

  it('goes up after two clean exercises and down after two shaky ones of three', () => {
    const s = newSkillState();
    expect(recordSkill(s, of, 0, true, 1, 1)).toBeNull();
    expect(recordSkill(s, of, 0, true, 1, 1)).toEqual({ skill: 'frac.of', from: 0, to: 1 });
    expect(recordSkill(s, of, 1, false, 1, 1)).toBeNull();
    expect(recordSkill(s, of, 1, true, 1, 1)).toBeNull();
    expect(recordSkill(s, of, 1, false, 1, 1)).toEqual({ skill: 'frac.of', from: 1, to: 0 });
    expect(s.played).toBe(5);
  });

  it('brings the player along when a page asks higher up and it goes well, and never drops below the ground', () => {
    const s = newSkillState();
    expect(recordSkill(s, of, 4, true, 1, 1)).toEqual({ skill: 'frac.of', from: 0, to: 4 });
    expect(recordSkill(s, of, 4, true, 1, 1)).toEqual({ skill: 'frac.of', from: 4, to: 5 });
    const low = newSkillState();
    recordSkill(low, of, 0, false, 1, 1);
    expect(recordSkill(low, of, 0, false, 1, 1)).toBeNull();
    expect(low.rung).toBe(0);
    // a slip high up brings the player down from there, not from the bottom
    const high = newSkillState();
    recordSkill(high, of, 4, false, 1, 1);
    recordSkill(high, of, 4, false, 1, 1);
    expect(high.rung).toBe(0);
  });

  it('is secure after four clean ones of the last five at the rung asked for', () => {
    const s = newSkillState();
    for (let i = 0; i < 3; i++) recordSkill(s, of, 5, true, 1, 1);
    expect(isSecureAt(s, 5)).toBe(false);
    recordSkill(s, of, 5, true, 1, 1);
    expect(isSecureAt(s, 5)).toBe(true);
    expect(isSecureAt(s, 6)).toBe(false);
    expect(isSecureAt(undefined, 0)).toBe(false);
  });
});

describe('a page of skills', () => {
  const page = pageDef({
    id: 'test-skills',
    chapter: 7,
    kind: 'skills',
    theme: 'test',
    skills: { own: [{ skill: 'frac.of', from: 1, to: 2 }], review: [{ skill: 'frac.name', from: 1, to: 2 }] },
  });

  it('is planned by time, starts gently and brings an older skill back in between', () => {
    const d = open(page);
    expect(d.session.plan.length).toBeGreaterThanOrEqual(6);
    expect(d.session.plan.length).toBeLessThanOrEqual(12);
    expect(d.session.plan[0]).toEqual({ r: 'skill', role: 'easy', at: 0 });
    expect(d.session.plan.some((s) => s.r === 'skill' && s.role === 'review')).toBe(true);
    const v = view(d);
    expect(v.kind).toBe('skill');
    expect(v.skill?.id).toBe('frac.of');
    expect(v.skill?.support).toBe('see');
    expect(v.skill?.model?.type).toBe('strip');
  });

  it('is finished by right answers, and the skill climbs its ladder on the way', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const d = finish(open(page, newLearner(), seed));
      expect(d.session.end).toBe('painted');
      const state = d.learner.skills['frac.of'];
      expect(state?.played).toBeGreaterThanOrEqual(4);
      // the page's ceiling is level 2 without its picture: rung 3
      expect(state?.rung).toBeGreaterThanOrEqual(3);
      expect(eventsOf(d.all, 'skill').length).toBeGreaterThan(0);
      // nothing asked above the page's ceiling
      for (const e of eventsOf(d.all, 'next')) {
        const ref = readSkillItem(e.problem);
        if (ref?.skill === 'frac.of') expect(ref.level).toBeLessThanOrEqual(2);
      }
      // no sum twice in a row
      const items = eventsOf(d.all, 'next').map((e) => JSON.stringify(exerciseOf(e.problem).steps));
      for (let i = 1; i < items.length; i++) expect(items[i], `seed ${seed}`).not.toBe(items[i - 1]);
    }
  });

  it('starts a page higher up for a player who has not been there, and comes down when it is too hard', () => {
    const hard = pageDef({
      id: 'test-skills-high',
      chapter: 8,
      kind: 'skills',
      theme: 'test',
      skills: { own: [{ skill: 'frac.of', from: 3, to: 4 }], review: [] },
    });
    const d = open(hard);
    expect(view(d).skill?.level).toBe(3);
    // every answer wrong until Stip shows it: the page eases off and still ends
    finish(d, (v) => ({ typed: v.shown ? v.expected : v.expected + 1 }));
    expect(d.session.finished).toBe(true);
    expect(d.learner.skills['frac.of']?.rung ?? 0).toBeLessThan(firstRungOf(skillOf('frac.of'), 3));
  });

  it('gives a hint as small sums, and a named slip is still a wrong answer', () => {
    const bare = pageDef({
      id: 'test-skills-bare',
      chapter: 7,
      kind: 'skills',
      theme: 'test',
      skills: { own: [{ skill: 'frac.of', from: 2, to: 2 }], review: [] },
    });
    const learner = newLearner();
    learner.skills['frac.of'] = { ...newSkillState(), rung: 3, played: 4 };
    const d = open(bare, learner, 7);
    // the gentle start has its picture; what follows is asked bare, at the player's own rung
    while (view(d).n === 1) right(d);
    const v = view(d);
    expect(v.skill?.support).toBe('bare');
    expect(v.skill?.hint).not.toBeNull();
    wrong(d);
    expect(eventsOf(d.events, 'wrong')).toHaveLength(1);
    hint(d);
    expect(view(d).step).toBe('small');
    right(d);
    right(d);
    expect(view(d).step).toBe('skill');
    right(d);
    expect(d.session.finished || view(d).n === v.n + 1).toBe(true);
  });

  it('takes decimals as typed', () => {
    const money = pageDef({
      id: 'test-skills-money',
      chapter: 8,
      kind: 'skills',
      theme: 'test',
      skills: { own: [{ skill: 'frac.of', from: 4, to: 4 }], review: [] },
    });
    const d = open(money, newLearner(), 3);
    const v = view(d);
    expect(v.places).toBe(2);
    expect(v.maxDigits).toBeGreaterThanOrEqual(3);
    const typed = Number(v.expected.toFixed(2));
    expect(eventsOf(right(d), 'right')).toHaveLength(1);
    expect(typed).toBe(v.expected);
  });
});
