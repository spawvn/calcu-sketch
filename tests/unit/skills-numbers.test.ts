import { describe, expect, it, vi } from 'vitest';
import { NUMBER_SKILLS } from '../../src/core/skills/defs/numbers';
import { placesOf, round, same } from '../../src/core/skills/num';
import type { Exercise, ExStep, Skill } from '../../src/core/skills/types';
import { en } from '../../src/i18n/en';
import { nl } from '../../src/i18n/nl';
import { numbersEn, numbersNl } from '../../src/i18n/skills/numbers';
import { describeSkills, everyExercise, type Made, makeOf, SEEDS } from '../sim/skillcheck';

vi.setConfig({ testTimeout: 60_000 });

// the word for what is left over is one the game already has
describeSkills('numbers', NUMBER_SKILLS, { nl: { ...nl, ...numbersNl }, en: { ...en, ...numbersEn } });

const skill = (id: string): Skill => NUMBER_SKILLS.find((s) => s.id === id) as Skill;
const every = (id: string): Made[] => [...everyExercise([skill(id)], SEEDS)];
const read = (text: string | number | undefined): number =>
  Number(String(text).replaceAll('.', '').replace(',', '.'));
const isNumber = (t: string): boolean => /^\d[\d.]*(,\d+)?$/.test(t);
const last = (ex: Exercise): ExStep => ex.steps.at(-1) as ExStep;

/** A sum with brackets, worked out by the rules (a little recursive reader, apart from the generator). */
function calc(tokens: string[]): number {
  let i = 0;
  const atom = (): number => {
    const t = tokens[i++] as string;
    if (t !== '(') {
      if (!isNumber(t)) throw new Error(`not a number: ${t} in ${tokens.join(' ')}`);
      return read(t);
    }
    const inside = plus();
    i++;
    return inside;
  };
  const times = (): number => {
    let v = atom();
    while (tokens[i] === '×' || tokens[i] === ':') v = tokens[i++] === '×' ? v * atom() : v / atom();
    return v;
  };
  const plus = (): number => {
    let v = times();
    while (tokens[i] === '+' || tokens[i] === '−') v = tokens[i++] === '+' ? v + times() : v - times();
    return v;
  };
  const v = plus();
  if (i !== tokens.length) throw new Error(`not read to the end: ${tokens.join(' ')}`);
  return v;
}

/** Rounded by looking at the digit behind the cut, on paper: another way than the generator's. */
function byRule(n: number, unit: number): number {
  const digits = String(n);
  const cut = digits.length - (String(unit).length - 1);
  const kept = Number(digits.slice(0, cut) || '0');
  return (kept + (Number(digits[cut]) >= 5 ? 1 : 0)) * unit;
}
const UNIT: Record<string, number> = Object.fromEntries(
  [1, 2, 3, 4, 5, 6].map((e) => [`@sk.num.unit.${e}`, 10 ** e]),
);
const unitOf = (value: string | number | undefined): number => UNIT[String(value)] as number;

/** What a small sum comes to: a sum, a rounding to a round number, or a rest. */
function smallIsRight(tokens: string[], expected: number): boolean {
  const list = tokens.filter((t) => t !== '€');
  if (list.includes('w:word.rest')) return read(list[0]) % read(list[2]) === expected;
  // the rounding itself is checked with the estimates below
  if (list.includes('≈')) return Math.abs(read(list[0]) - expected) <= read(list[0]) / 2;
  return same(calc(list), expected);
}

describe('numbers, worked out again', () => {
  it('has small sums that are right and can be typed, a hint and slips with every step', () => {
    for (const { at, ex } of everyExercise(NUMBER_SKILLS))
      for (const st of ex.steps) {
        expect(st.hint.say, at).not.toBeNull();
        expect(st.slips.length, `${at}: ${st.tokens.join(' ')}`).toBeGreaterThan(0);
        for (const sl of st.slips) expect(placesOf(sl.typed), at).toBeLessThanOrEqual(st.places);
        for (const sm of st.hint.steps) {
          expect(
            smallIsRight(sm.tokens, sm.expected),
            `${at}: ${sm.tokens.join(' ')} -> ${sm.expected}`,
          ).toBe(true);
          expect(placesOf(sm.expected), at).toBeLessThanOrEqual(st.places);
        }
      }
  });

  it('num.place: every digit is worth its place', () => {
    const lengths = [[4], [5], [6, 7]];
    for (const { at, ex, level, support } of every('num.place')) {
      const st = last(ex);
      const t = st.tokens;
      if (level <= 3) {
        let n: number;
        if (t.includes('w:word.within')) {
          n = read(t[2]);
          const digits = String(n);
          const i = digits.indexOf(String(t[0]));
          expect(digits.lastIndexOf(String(t[0])), `${at}: the digit is there once`).toBe(i);
          expect(st.expected, at).toBe(Number(t[0]) * 10 ** (digits.length - 1 - i));
        } else if (t.includes('=')) {
          n = read(t[0]);
          const rest = t.slice(2).filter(isNumber).map(read);
          expect(st.expected, at).toBe(n - rest.reduce((a, b) => a + b, 0));
        } else {
          n = calc(t);
          expect(st.expected, at).toBe(n);
        }
        expect(lengths[level - 1], at).toContain(String(n).length);
      } else {
        const inMillions = (x: string | undefined, w: string | undefined): number =>
          w === 'w:word.million' ? read(x) * 1e6 : w === 'w:word.milliard' ? read(x) * 1e9 : read(x);
        for (const s of ex.steps) {
          const eq = s.tokens.indexOf('=');
          if (eq < 0) {
            expect(s.expected, at).toBe(calc(s.tokens));
            continue;
          }
          const left = inMillions(s.tokens[0], s.tokens[1]);
          const right = inMillions(String(s.expected).replace('.', ','), s.tokens[eq + 2]);
          expect(Math.abs(left - right), `${at}: ${s.tokens.join(' ')} ${s.expected}`).toBeLessThan(0.01);
        }
      }
      if (support === 'see') expect(ex.model?.type, at).toBe('place');
    }
  });

  it('num.place: a chart shows the number of the sum, and never the answer', () => {
    for (const { at, ex } of everyExercise([skill('num.place'), skill('num.zeros')])) {
      const model = ex.model;
      if (model?.type !== 'place') continue;
      expect(model.columns.at(-1), at).toBe(0);
      const printed = ex.steps.flatMap((s) => s.tokens.filter(isNumber).map(read));
      for (const r of model.rows) {
        expect(r.digits.length, at).toBe(model.columns.length);
        if (r.slot)
          expect(
            r.digits.every((d) => d === null),
            at,
          ).toBe(true);
        else expect(printed, at).toContain(Number(r.digits.map((d) => d ?? '').join('')));
      }
      const widest = Math.max(...ex.steps.filter((s) => s.slot).map((s) => String(s.expected).length), 0);
      expect(widest, at).toBeLessThanOrEqual(model.columns.length);
    }
  });

  it('num.line: jumps, the middle and marks, read from the line itself', () => {
    const max = [10000, 100000, 10000000];
    const seen = new Set<string>();
    for (const { at, ex, level } of every('num.line')) {
      const model = ex.model;
      if (model?.type !== 'line') throw new Error(`${at}: the line is the question`);
      seen.add(String(ex.story?.key));
      expect(
        model.from >= 0 && model.to <= (max[level - 1] as number),
        `${at}: ${model.from}-${model.to}`,
      ).toBe(true);
      // where each mark is drawn is where its number belongs, and its number is not written yet
      for (const m of model.marks) {
        const st = ex.steps.find((s) => s.slot === m.slot);
        expect(st?.expected, at).toBe(m.at);
        expect(m.label, at).toBeNull();
        expect(m.at > model.from && m.at < model.to, at).toBe(true);
      }
      if (ex.story?.key === 'sk.num.line.half')
        expect(last(ex).expected, at).toBe((model.from + model.to) / 2);
      else if (ex.story?.key === 'sk.num.line.read') {
        expect(ex.steps[0]?.expected, at).toBe((model.to - model.from) / 10);
        expect((last(ex).expected - model.from) % model.minor, at).toBe(0);
      } else {
        let here = read(ex.steps[0]?.tokens[0]);
        for (const st of ex.steps) {
          expect(read(st.tokens[0]), at).toBe(here);
          here = calc(st.tokens);
          expect(st.expected, at).toBe(here);
        }
      }
    }
    expect(seen.size).toBe(4);
  });

  it('num.round: by the digit behind the cut', () => {
    const units = [[10, 100], [1000], [10000, 100000], [10, 1000, 100000, 1000000]];
    const largest = [10000, 100000, 10000000, 500000000];
    for (const { at, ex, level, support } of every('num.round')) {
      const st = last(ex);
      const n = read(st.tokens[0]);
      const unit = unitOf(st.ask?.params?.unit);
      expect(units[level - 1], at).toContain(unit);
      expect(n < (largest[level - 1] as number) && n % unit !== 0, at).toBe(true);
      const want = byRule(n, unit);
      expect(st.expected, `${at}: ${n} to ${unit}`).toBe(
        st.tokens.includes('w:word.million') ? round(want / 1e6, 1) : want,
      );
      if (support === 'see') {
        const [lo, hi] = ex.steps as [ExStep, ExStep];
        expect(hi.expected - lo.expected, at).toBe(unit);
        expect(lo.expected < n && n < hi.expected, at).toBe(true);
        if (ex.model?.type !== 'line') throw new Error(`${at}: no line`);
        expect([lo.expected, hi.expected], at).not.toContain(ex.model.from);
        expect([lo.expected, hi.expected], at).not.toContain(ex.model.to);
        expect(ex.model.from, at).toBeGreaterThanOrEqual(0);
      }
      // a tie is only asked where the rule is known
      if (level <= 2) expect(n % unit, at).not.toBe(unit / 2);
    }
  });

  it('num.zeros: the sum itself, with round numbers of its level', () => {
    const largest = [10000, 9000, 100000, 100000000];
    for (const { at, ex, level } of every('num.zeros')) {
      for (const st of ex.steps) expect(st.expected, `${at}: ${st.tokens.join(' ')}`).toBe(calc(st.tokens));
      const [a, , b] = last(ex).tokens.map(read) as [number, number, number];
      expect(Math.max(a, b, last(ex).expected), at).toBeLessThanOrEqual(largest[level - 1] as number);
      expect(a % 10 === 0 || b % 10 === 0, at).toBe(true);
      if (level === 1) expect(a % 100 === 0 && b % 100 === 0, at).toBe(true);
      if (level === 2) expect(a % 10 === 0 && b % 10 === 0, at).toBe(false);
      if (level >= 3) expect(a % 10 === 0 && b % 10 === 0, at).toBe(true);
    }
  });

  it('num.estimate: rounds as it says, then does the easy sum', () => {
    for (const { at, ex, level, support } of every('num.estimate')) {
      const st = last(ex);
      if (support === 'see' && level === 1) {
        const names = ex.story?.params as Record<string, string>;
        const [a, b] = ex.steps as [ExStep, ExStep];
        expect(a.expected, at).toBe(byRule(read(names.a), 1000));
        expect(b.expected, at).toBe(byRule(read(names.b), 1000));
        expect(st.expected, at).toBe(calc([String(a.expected), names.sign as string, String(b.expected)]));
        continue;
      }
      if (support === 'see') {
        // written out: every number that is made round has its own step and its own place under the sum
        const model = ex.model;
        if (model?.type !== 'tree') throw new Error(`${at}: the sum is not written out`);
        const whole = model.tokens.filter((x) => x !== '€');
        const sign = whole[1] as string;
        let [ra, rb] = [read(whole[0]), read(whole[2])];
        const rounding = ex.steps.slice(0, -1);
        expect(rounding.length, at).toBeGreaterThan(0);
        for (const r of rounding) {
          const n = read(r.tokens.filter((x) => x !== '€')[0]);
          const key = r.ask?.key;
          const want =
            key === 'sk.num.estimate.see.euros'
              ? Math.round(n)
              : byRule(n, key === 'sk.num.estimate.see.hundreds' ? 100 : unitOf(r.ask?.params?.unit));
          expect(r.expected, `${at}: ${n}`).toBe(want);
          expect(r.expected, at).not.toBe(n);
          expect([read(whole[0]), read(whole[2])], at).toContain(n);
          if (r.slot === 'ra') ra = r.expected;
          else rb = r.expected;
        }
        expect(st.expected, `${at}: ${whole.join(' ')}`).toBe(calc([String(ra), sign, String(rb)]));
        expect(calc(st.tokens.filter((x) => x !== '€' && x !== '=' && x !== '?')), at).toBe(st.expected);
        // the lines under the sum: the round numbers under their own numbers, then one number for all of it
        expect(model.lines, at).toHaveLength(2);
        expect(model.lines[1], at).toEqual([expect.objectContaining({ from: 0, slot: 'a' })]);
        continue;
      }
      const t = st.tokens.filter((x) => x !== '€');
      const [a, sign, b] = [read(t[0]), t[1] as string, read(t[2])];
      const params = st.ask?.params ?? {};
      const key = st.ask?.key;
      let [ra, rb] = [a, b];
      if (key === 'sk.num.estimate.same') {
        ra = byRule(a, unitOf(params.unit));
        rb = byRule(b, unitOf(params.unit));
      } else if (key === 'sk.num.estimate.two') {
        ra = byRule(a, unitOf(params.ua));
        rb = byRule(b, unitOf(params.ub));
      } else if (key === 'sk.num.estimate.one') rb = byRule(b, unitOf(params.ub));
      else if (key === 'sk.num.estimate.price') rb = Math.round(b);
      else rb = byRule(b, 100);
      expect(st.expected, `${at}: ${t.join(' ')}`).toBe(calc([String(ra), sign, String(rb)]));
      expect(rb, at).not.toBe(b);
    }
  });

  it('num.order: worked out by the rules, and the usual mistake gives another number', () => {
    for (const { at, ex, level, support } of every('num.order')) {
      const { expected, slips } = last(ex);
      const model = ex.model;
      // with its picture the whole sum stands on the sheet, and every step is one part of it
      const tokens = model?.type === 'tree' ? model.tokens : last(ex).tokens;
      expect(expected, `${at}: ${tokens.join(' ')}`).toBe(calc(tokens));
      for (const sl of slips) expect(sl.typed, at).not.toBe(expected);
      if (support === 'see') {
        if (model?.type !== 'tree') throw new Error(`${at}: the sum is not written out`);
        expect(ex.steps.length, at).toBeGreaterThanOrEqual(2);
        for (const st of ex.steps) expect(st.expected, `${at}: ${st.tokens.join(' ')}`).toBe(calc(st.tokens));
        // every part is worked out on a line of its own or beside one it does not touch; the last line is the answer
        const slots = model.lines.map((l) => l.filter((it) => it.slot).map((it) => it.slot));
        expect(slots.flat(), at).toEqual(ex.steps.map((st) => st.slot));
        expect(model.lines.at(-1), at).toEqual([
          expect.objectContaining({ from: 0, to: tokens.length - 1, slot: last(ex).slot }),
        ]);
        // a part is one small sum of what stands on the line above it
        model.lines.forEach((l, i) => {
          const above = i === 0 ? tokens.map((_, k) => ({ from: k, to: k })) : (model.lines[i - 1] ?? []);
          for (const it of l)
            if (it.slot && !above.some((a) => a.from === it.from && a.to === it.to))
              expect(above.filter((a) => a.from >= it.from && a.to <= it.to).length, at).toBeGreaterThan(1);
        });
      } else expect(model, at).toBeNull();
      if (level < 3) expect(tokens.includes('('), at).toBe(level === 2);
      if (level === 3) expect(tokens, at).toContain(':');
      else expect(tokens, at).not.toContain(':');
      expect(expected, at).toBeLessThanOrEqual(200);
    }
  });

  it('num.divis: the rest, and the nearest number without one', () => {
    for (const { at, ex, level, support } of every('num.divis')) {
      const st = last(ex);
      const n = read(st.ask?.params?.n);
      const d = Number(st.ask?.params?.d);
      expect(level === 1 ? [2, 5, 10] : [3, 4, 9], at).toContain(d);
      if (support === 'see') {
        // the number in cards: the cards that decide, what they come to, and the rest by d
        const model = ex.model;
        if (model?.type !== 'digits') throw new Error(`${at}: the number is not in cards`);
        const digits = [...String(n)].map(Number);
        const adds = d === 3 || d === 9;
        expect([model.n, model.by, model.plus], at).toEqual([n, d, adds]);
        expect(model.last, at).toBe(adds ? digits.length : d === 4 ? 2 : 1);
        const counted = digits.slice(-model.last);
        const comes = adds ? counted.reduce((a, b) => a + b, 0) : Number(counted.join(''));
        const add = ex.steps.find((x) => x.slot === 'sum');
        expect(add?.expected ?? model.first.n, at).toBe(comes);
        expect(model.first.slot, at).toBe(add ? 'sum' : null);
        // the coloured cards have the same rest as the whole number
        const rest = ex.steps.find((x) => x.slot === 'rest') as ExStep;
        expect(rest.expected, at).toBe(n % d);
        expect(comes % d, at).toBe(n % d);
        expect([read(rest.tokens[0]), read(rest.tokens[2])], at).toEqual([n, d]);
      } else expect(ex.model, at).toBeNull();
      if (st.ask?.key === 'sk.num.divis.rest') {
        expect(st.expected, at).toBe(n - Math.floor(n / d) * d);
        expect([read(st.tokens[0]), read(st.tokens[2])], at).toEqual([n, d]);
        continue;
      }
      const dir = st.ask?.key?.endsWith('below') ? -1 : 1;
      let want = n + dir;
      while (want % d !== 0) want += dir;
      expect(st.expected, at).toBe(want);
    }
  });

  it('num.divis: only sends the player on from the last digit where that digit decides', () => {
    const said = { last: 0, two: 0 };
    for (const { at, ex } of every('num.divis')) {
      const st = last(ex);
      const [n, d] = [read(st.ask?.params?.n), Number(st.ask?.params?.d)];
      for (const sl of st.slips) {
        if (sl.say.key === 'sk.num.divis.slip.last') {
          // taking out d as often as it goes has to end at the rest
          expect(sl.typed >= d && sl.typed % d === st.expected, `${at}: ${n} : ${d}`).toBe(true);
          said.last++;
        }
        if (sl.say.key === 'sk.num.divis.slip.lasttwo') {
          expect(d, at).toBe(4);
          expect((n % 100) % d, at).toBe(st.expected);
          said.two++;
        }
      }
    }
    expect(Math.min(said.last, said.two)).toBeGreaterThan(0);
  });

  it('says there is a zero too many or too few only where that is so', () => {
    for (const { at, ex } of everyExercise(NUMBER_SKILLS))
      for (const st of ex.steps)
        for (const sl of st.slips) {
          const what = `${at}: ${sl.typed} for ${st.expected}`;
          if (sl.say.key === 'sk.num.slip.many') expect(same(sl.typed, st.expected * 10), what).toBe(true);
          if (sl.say.key === 'sk.num.slip.few') expect(same(sl.typed * 10, st.expected), what).toBe(true);
        }
  });

  it('num.round: says how round, and names a number that is not round enough', () => {
    let named = 0;
    for (const { at, ex, support } of every('num.round')) {
      if (support !== 'see') continue;
      for (const st of ex.steps.slice(0, 2)) {
        const n = read(st.ask?.params?.n);
        const unit = unitOf(st.ask?.params?.unit);
        for (const sl of st.slips) {
          // a jump of the wrong size, not a zero too many
          if (sl.say.key === 'sk.num.line.slip.jump') expect(read(sl.say.params?.jump), at).toBe(unit);
          if (sl.say.key !== 'sk.num.round.slip.fine') continue;
          expect(sl.typed % (unit / 10), at).toBe(0);
          expect(sl.typed % unit, at).not.toBe(0);
          expect(Math.abs(sl.typed - n), at).toBeLessThan(unit / 10);
          named++;
        }
      }
    }
    expect(named).toBeGreaterThan(0);
  });

  it('num.place: has two digits to choose from, and names a zero left out behind the comma', () => {
    for (const { at, ex, level } of everyExercise([skill('num.place')], 1000)) {
      const st = last(ex);
      if (level <= 3) {
        if (st.tokens.includes('w:word.within')) expect(read(st.tokens[2]), at).not.toBe(st.expected);
        continue;
      }
      if (st.places !== 2) continue;
      const [whole = '', behind = ''] = st.expected.toFixed(2).split('.');
      const zero = st.slips.filter((s) => s.say.key === 'sk.num.place.slip.zero').map((s) => s.typed);
      expect(zero, at).toEqual(behind.startsWith('0') ? [Number(`${whole}.${behind[1]}`)] : []);
    }
  });

  it('makes dozens of different sums at every level', () => {
    for (const s of NUMBER_SKILLS)
      for (let level = 1; level <= s.levels; level++) {
        const seen = new Set<string>();
        for (let seed = 0; seed < 150; seed++) {
          const ex = makeOf(s, level, 'bare', seed);
          seen.add(JSON.stringify([ex.story, ex.steps.map((x) => [x.tokens, x.ask, x.expected])]));
        }
        expect(seen.size, `${s.id} ${level}`).toBeGreaterThanOrEqual(36);
      }
  });
});

describe('texts of the numbers', () => {
  it('uses every line, and the same blanks in both languages', () => {
    const blanks = (t: string): string[] => [...new Set(t.match(/\{\w+\}/g) ?? [])].sort();
    for (const key of Object.keys(numbersEn) as (keyof typeof numbersEn)[])
      expect(blanks(numbersNl[key]), key).toEqual(blanks(numbersEn[key]));
    const said = new Set<string>();
    for (const { ex } of everyExercise(NUMBER_SKILLS, 400))
      for (const m of JSON.stringify(ex).matchAll(/"(?:@|w:)?((?:sk|word|thing)\.[\w.]+)"/g))
        said.add(m[1] as string);
    expect(Object.keys(numbersEn).filter((k) => !said.has(k))).toEqual([]);
  });
});
