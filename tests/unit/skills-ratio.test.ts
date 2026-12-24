import { describe, expect, it, vi } from 'vitest';
import { RATIO_SKILLS } from '../../src/core/skills/defs/ratio';
import { placesOf, round, same } from '../../src/core/skills/num';
import type { Cell, Exercise, ExStep, Skill } from '../../src/core/skills/types';
import { fractionsEn, fractionsNl } from '../../src/i18n/skills/fractions';
import { ratioEn, ratioNl } from '../../src/i18n/skills/ratio';
import { describeSkills, everyExercise, type Made, makeOf, SEEDS } from '../sim/skillcheck';

vi.setConfig({ testTimeout: 60_000 });

const texts = { nl: { ...fractionsNl, ...ratioNl }, en: { ...fractionsEn, ...ratioEn } };

describeSkills('ratios', RATIO_SKILLS, texts);

const skill = (id: string): Skill => RATIO_SKILLS.find((s) => s.id === id) as Skill;
const every = (id: string): Made[] => [...everyExercise([skill(id)], SEEDS)];

/** A number as it is printed, read back: "12.500" and "7,50". */
const read = (text: string | number | undefined): number =>
  Number(String(text).replaceAll('.', '').replace(',', '.'));
const isNumber = (t: string): boolean => /^\d[\d.]*(,\d+)?$/.test(t);

/** × and : first, then + and −, from left to right. */
function calc(all: string[]): number {
  const tokens = all.filter((t) => t !== '€');
  const terms: number[] = [];
  let sign = 1;
  let op = '';
  for (const t of tokens) {
    if (t === '+' || t === '−') sign = t === '+' ? 1 : -1;
    else if (t === '×' || t === ':') op = t;
    else if (op) {
      const last = terms.pop() as number;
      terms.push(op === '×' ? last * read(t) : last / read(t));
      op = '';
    } else terms.push(sign * read(t));
  }
  return terms.reduce((a, b) => a + b, 0);
}
const CM: Record<string, number> = { cm: 1, m: 100, km: 100000 };

/** What a plain sum or a change of units comes to; null when the numbers are in the story. */
function outcome(tokens: string[]): number | null {
  if (tokens.some((t) => t.startsWith('w:') && !/hours?$/.test(t))) return null;
  const at = tokens.indexOf('=');
  const plain = (list: string[]): string[] => list.filter((t) => isNumber(t) || '+−×:'.includes(t));
  if (at < 0) return tokens.includes('?') ? null : calc(tokens);
  const left = tokens.slice(0, at);
  const right = tokens.slice(at + 1);
  if (left.includes('?')) {
    // 4 × ? = 12 and 12 : ? = 4
    const [a, sign] = left as [string, string];
    return sign === '×' ? read(right[0]) / read(a) : read(a) / read(right[0]);
  }
  const from = CM[left.at(-1) as string];
  const to = CM[right.at(-1) as string];
  if (from && to) return (calc(plain(left)) * from) / to;
  if (plain(left).length < 3) return null;
  return calc(plain(left));
}

const answerOf = (ex: Exercise): number => (ex.steps.at(-1) as ExStep).expected;
const p = (ex: Exercise, name: string): number => read(ex.story?.params?.[name]);
/** The number in front of the first `=`: what the bare sum asks about. */
const first = (ex: Exercise): number => read((ex.steps[0] as ExStep).tokens.find(isNumber));

describe('ratios, worked out again', () => {
  it('has the right outcome in every plain sum, of the steps and of the hints', () => {
    let checked = 0;
    for (const { at, ex } of everyExercise(RATIO_SKILLS)) {
      for (const st of ex.steps) {
        const o = outcome(st.tokens);
        if (o !== null) {
          expect(same(o, st.expected), `${at}: ${st.tokens.join(' ')} -> ${st.expected}`).toBe(true);
          checked++;
        }
        for (const sm of st.hint.steps) {
          const so = outcome(sm.tokens);
          expect(so, `${at}: ${sm.tokens.join(' ')}`).not.toBeNull();
          expect(same(so as number, sm.expected), `${at}: ${sm.tokens.join(' ')} -> ${sm.expected}`).toBe(
            true,
          );
          // a small sum can be typed: the box takes a comma only when the step's own answer does
          expect(placesOf(sm.expected), `${at}: ${sm.tokens.join(' ')}`).toBeLessThanOrEqual(st.places);
        }
      }
    }
    expect(checked).toBeGreaterThan(3000);
  });

  it('fills a table in which both rows grow together, with arrows that tell the truth', () => {
    for (const { at, ex, support } of everyExercise(RATIO_SKILLS)) {
      if (support === 'bare') {
        expect(ex.model, at).toBeNull();
        expect(ex.steps, at).toHaveLength(1);
        continue;
      }
      const model = ex.model;
      if (model?.type !== 'table') throw new Error(`${at}: no table`);
      const typed = new Map(ex.steps.map((s) => [s.slot, s.expected]));
      const value = (c: Cell): number => {
        const n = 'slot' in c ? typed.get(c.slot) : c.n;
        expect(n, `${at}: a cell nobody fills`).toBeDefined();
        expect(placesOf(n as number), at).toBeLessThanOrEqual(c.places);
        return n as number;
      };
      const cols = model.cols.map(([a, b]) => [value(a), value(b)] as const);
      const offers = ex.story?.key === 'sk.ratio.buy';
      cols.forEach(([a, b], i) => {
        // two offers beside each other are two ratios
        const [x, y] = cols[offers && i >= 2 ? 2 : 0] as readonly [number, number];
        expect(Math.abs(a * y - b * x), `${at}: column ${i}`).toBeLessThan(1e-6);
      });
      for (const arrow of model.arrows) {
        const by = arrow.slot ? typed.get(arrow.slot) : arrow.by;
        expect(by, at).toBe(arrow.by);
        for (const r of [0, 1] as const) {
          const a = cols[arrow.from]?.[r] as number;
          const b = cols[arrow.to]?.[r] as number;
          expect(same(round(arrow.op === '×' ? a * arrow.by : a / arrow.by, 6), b), `${at}: arrow`).toBe(
            true,
          );
        }
      }
    }
  });

  it('gives a hint with every step, and no slip the box cannot take', () => {
    for (const { at, ex } of everyExercise(RATIO_SKILLS)) {
      for (const st of ex.steps) {
        expect(st.hint.say, at).not.toBeNull();
        // 4 : ? = 2 has no typical mistake: the difference is the answer too
        if (st.slot !== 'f') expect(st.slips.length, `${at}: ${st.tokens.join(' ')}`).toBeGreaterThan(0);
        for (const sl of st.slips) expect(placesOf(sl.typed), at).toBeLessThanOrEqual(st.places);
        if (st.tokens.includes('€') && st.slot !== 'f' && st.tokens.join(' ').includes('€ ?'))
          expect(st.places, at).toBe(2);
      }
    }
  });

  it('ratio.table: the same number for each, times what is asked', () => {
    for (const { at, ex, level, support } of every('ratio.table')) {
      const given = level === 2 ? p(ex, 'price') : p(ex, 'b');
      const a = p(ex, 'a');
      const st = ex.steps.at(-1) as ExStep;
      const x = support === 'bare' ? first(ex) : read(st.ask?.params?.x);
      expect(answerOf(ex), at).toBe(round((given / a) * x, 2));
      expect(x, at).not.toBe(a);
      if (level === 1) expect(given <= 60 && a <= 6 && x <= 10, at).toBe(true);
      if (level === 2) expect(a <= 60 && x <= 60 && given <= 60, at).toBe(true);
      // from the third level on, neither number is a multiple of the other
      if (level >= 3) expect(a % x !== 0 && x % a !== 0, at).toBe(true);
      if (level === 3) expect(Number.isInteger(given), at).toBe(true);
    }
  });

  it('ratio.per: so many in so many', () => {
    for (const { at, ex, level, support } of every('ratio.per')) {
      if (level < 3) {
        const [n, d, whole] = [p(ex, 'n'), p(ex, 'd'), p(ex, 'whole')];
        expect(answerOf(ex), at).toBe((whole / d) * n);
        expect(level === 1 ? n === 1 && whole <= 400 : n > 1 && n < d && whole <= 1500, at).toBe(true);
        continue;
      }
      const r = p(ex, 'r');
      const ask = ex.steps.at(-1)?.ask;
      const back = ask?.key === 'sk.ratio.fuel.litres';
      const known = read(ask?.params?.[back ? 'km' : 'l']);
      if (support === 'bare') expect(first(ex), at).toBe(known);
      expect(answerOf(ex), at).toBe(back ? known / r : known * r);
      expect(back ? known : answerOf(ex), at).toBeLessThanOrEqual(1500);
    }
  });

  it('ratio.scale: map and reality', () => {
    for (const { at, ex, level } of every('ratio.scale')) {
      const key = ex.story?.key ?? '';
      const s = read(String(ex.story?.params?.scale ?? '').split(' : ')[1]);
      const real =
        key === 'sk.ratio.map'
          ? p(ex, 'k') * p(ex, 'each')
          : key === 'sk.ratio.map.route'
            ? (p(ex, 'p') + p(ex, 'q')) * p(ex, 'each')
            : key === 'sk.ratio.scale.toreal'
              ? (p(ex, 'k') * s) / 100
              : key === 'sk.ratio.scale.topaper'
                ? (p(ex, 'm') * 100) / s
                : key === 'sk.ratio.scale.find'
                  ? (p(ex, 'm') * 100) / p(ex, 'k')
                  : key === 'sk.ratio.far.toreal'
                    ? (p(ex, 'k') * s) / 100000
                    : key === 'sk.ratio.far.topaper'
                      ? (p(ex, 'km') * 100000) / s
                      : (p(ex, 'km') * 100000) / p(ex, 'k');
      expect(same(round(real, 6), answerOf(ex)), `${at}: ${real}`).toBe(true);
      if (level === 3) expect(Number.isInteger(answerOf(ex)) && answerOf(ex) <= 12, at).toBe(true);
      if (level === 4) expect(answerOf(ex) >= 20 && answerOf(ex) <= 1000, at).toBe(true);
      if (level === 4) expect(p(ex, 'm'), at).toBeGreaterThanOrEqual(2);
      if (level === 5 && key === 'sk.ratio.far.find') expect(answerOf(ex) >= 200000, at).toBe(true);
    }
  });

  it('ratio.price: what one, a kilo or 100 g costs', () => {
    const grams = (text: string): number => {
      const [n, unit] = text.split(' ');
      return read(n) * (unit === 'kg' || unit === 'l' ? 1000 : 1);
    };
    for (const { at, ex, level } of every('ratio.price')) {
      const st = ex.steps.at(-1) as ExStep;
      expect(st.places, at).toBe(2);
      if (level === 4) {
        const one = [p(ex, 'pa') / p(ex, 'a'), p(ex, 'pb') / p(ex, 'b')];
        expect(answerOf(ex), at).toBe(round(Math.min(...one), 2));
        expect(Math.abs((one[0] as number) - (one[1] as number)), at).toBeGreaterThan(0.04);
      } else if (level === 2) {
        const x = Number(st.ask?.params?.x ?? 1);
        expect(answerOf(ex), at).toBe(round((p(ex, 'price') / p(ex, 'a')) * x, 2));
      } else {
        const from = grams(String(ex.story?.params?.x));
        const to = grams(String(st.ask?.params?.x));
        expect(answerOf(ex), at).toBe(round((p(ex, 'price') / from) * to, 2));
        if (level === 1) expect([2, 4, 0.5, 0.25], at).toContain(to / from);
      }
      expect(answerOf(ex), at).toBeLessThanOrEqual(35);
    }
  });

  it('ratio.speed: distance, time and km an hour', () => {
    for (const { at, ex, level, support } of every('ratio.speed')) {
      const story = ex.story?.key;
      const ask = ex.steps.at(-1)?.ask;
      if (story === 'sk.ratio.speed') {
        const v = p(ex, 'v');
        const km = Number(ask?.params?.km);
        const want =
          ask?.key === 'sk.ratio.speed.far'
            ? v * Number(ask.params?.h)
            : ask?.key === 'sk.ratio.speed.long'
              ? km / v
              : ask?.key === 'sk.ratio.speed.minutes'
                ? (km / v) * 60
                : (v * Number(ask?.params?.t)) / 60;
        expect(same(round(want, 6), answerOf(ex)), `${at}: ${want}`).toBe(true);
        if (ask?.key === 'sk.ratio.speed.minutes') {
          expect(answerOf(ex), at).toBeLessThanOrEqual(105);
          if (support === 'bare') expect(first(ex), at).toBe(km);
        }
      } else {
        const hours =
          story === 'sk.ratio.speed.in.hours'
            ? p(ex, 'h')
            : story === 'sk.ratio.speed.in.half'
              ? p(ex, 'h') + 0.5
              : p(ex, 't') / 60;
        expect(same(round(p(ex, 'km') / hours, 6), answerOf(ex)), at).toBe(true);
        expect(answerOf(ex) >= 4 && answerOf(ex) <= 160, at).toBe(true);
        expect(level, at).toBeGreaterThan(1);
      }
    }
  });

  it('ratio.money: a made-up rate, there and back', () => {
    for (const { at, ex, level } of every('ratio.money')) {
      const r = p(ex, 'r');
      const params = ex.steps.at(-1)?.ask?.params;
      const want = level === 1 ? r * read(params?.e) : read(params?.x) / r;
      expect(same(round(want, 6), answerOf(ex)), `${at}: ${want}`).toBe(true);
      expect(Number.isInteger(answerOf(ex)), at).toBe(true);
    }
  });

  it('ratio.price: the slip for the first price names the weight that is asked', () => {
    let twice = 0;
    for (const { at, ex, level } of every('ratio.price')) {
      if (level !== 1) continue;
      for (const st of ex.steps) {
        const start = st.slips.find((s) => s.say.key === 'sk.ratio.slip.start');
        expect(start?.say.params?.to, at).toBe(st.ask?.params?.x);
        if (st.slips.some((s) => s.say.key === 'sk.ratio.halves.slip.once')) twice++;
      }
    }
    expect(twice).toBeGreaterThan(0);
  });

  it('speaks of zeros too many or missing only when that is what is wrong', () => {
    const factor: Record<string, number> = {
      'sk.ratio.slip.few': 0.1,
      'sk.ratio.slip.many': 10,
      'sk.ratio.slip.many.two': 100,
    };
    const seen = new Set<string>();
    for (const { at, ex } of everyExercise(RATIO_SKILLS))
      for (const st of ex.steps)
        for (const { typed, say } of st.slips) {
          const by = factor[say.key];
          if (by === undefined) continue;
          seen.add(say.key);
          expect(same(round(st.expected * by, 4), typed), `${at}: ${typed} for ${st.expected}`).toBe(true);
          if (by < 1) expect(st.expected % 10, `${at}: ${typed} for ${st.expected}`).toBe(0);
        }
    expect([...seen].sort()).toEqual(Object.keys(factor).sort());
  });

  it('ratio.speed: hours and minutes are turned into minutes by the help', () => {
    for (const { at, ex } of every('ratio.speed')) {
      if (ex.story?.key !== 'sk.ratio.speed.in.half') continue;
      const hint = ex.steps[0]?.hint.say;
      expect(hint?.key, at).toMatch(/^sk\.ratio\.speed\.half\./);
      expect(hint?.params?.t, at).toBe(p(ex, 'h') * 60 + 30);
    }
  });

  it('ratio.table: recipes and prices that can be true', () => {
    const each: Record<string, [number, number]> = {
      'sk.ratio.recipe.milk': [20, 40],
      'sk.ratio.recipe.flour': [10, 20],
      'sk.ratio.recipe.rice': [50, 75],
      'sk.ratio.recipe.soup': [0.2, 0.3],
      'sk.ratio.recipe.potatoes': [0.2, 0.3],
    };
    for (const { at, ex, level } of every('ratio.table')) {
      if (level === 2) expect(placesOf(p(ex, 'price') / p(ex, 'a')), at).toBeLessThanOrEqual(2);
      const range = each[ex.story?.key ?? ''];
      if (!range) continue;
      const one = round(p(ex, 'b') / p(ex, 'a'), 4);
      expect(one >= range[0] && one <= range[1], `${at}: ${one}`).toBe(true);
    }
  });

  it('makes dozens of different sums at every level', () => {
    for (const s of RATIO_SKILLS)
      for (let level = 1; level <= s.levels; level++) {
        const seen = new Set<string>();
        for (let seed = 0; seed < 150; seed++) {
          const ex = makeOf(s, level, 'bare', seed);
          seen.add(JSON.stringify([ex.story, ex.steps[0]?.tokens]));
        }
        expect(seen.size, `${s.id} ${level}`).toBeGreaterThanOrEqual(36);
      }
  });
});

describe('texts of the ratios', () => {
  it('uses every line, and the same blanks in both languages', () => {
    const blanks = (t: string): string[] => [...new Set(t.match(/\{\w+\}/g) ?? [])].sort();
    for (const key of Object.keys(ratioEn) as (keyof typeof ratioEn)[])
      expect(blanks(ratioNl[key]), key).toEqual(blanks(ratioEn[key]));
    const said = new Set<string>();
    for (const { ex } of everyExercise(RATIO_SKILLS, 400))
      for (const m of JSON.stringify(ex).matchAll(/"(?:@|w:)?((?:sk|word|thing)\.[\w.]+)"/g))
        said.add(m[1] as string);
    expect(Object.keys(ratioEn).filter((k) => !said.has(k))).toEqual([]);
  });
});
