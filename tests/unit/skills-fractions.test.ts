import { describe, expect, it, vi } from 'vitest';
import { FRACTION_SKILLS } from '../../src/core/skills/defs/fractions';
import { readFrac } from '../../src/core/skills/num';
import type { Exercise, ExStep, Skill, StripModel } from '../../src/core/skills/types';
import { fractionsEn, fractionsNl } from '../../src/i18n/skills/fractions';
import { describeSkills, everyExercise, type Made, makeOf, slotsOf } from '../sim/skillcheck';

vi.setConfig({ testTimeout: 60_000 });

describeSkills('fractions', FRACTION_SKILLS, { nl: fractionsNl, en: fractionsEn });

// Everything below works the sums out again from their tokens alone, in exact fractions.

const SEEDS = 200;

/** A fraction as two whole numbers, never simplified by anything but `eq`. */
type Q = readonly [bigint, bigint];
const q = (n: number, d = 1): Q => [BigInt(n), BigInt(d)];
const add = (a: Q, b: Q): Q => [a[0] * b[1] + b[0] * a[1], a[1] * b[1]];
const sub = (a: Q, b: Q): Q => [a[0] * b[1] - b[0] * a[1], a[1] * b[1]];
const mul = (a: Q, b: Q): Q => [a[0] * b[0], a[1] * b[1]];
const div = (a: Q, b: Q): Q => [a[0] * b[1], a[1] * b[0]];
const eq = (a: Q, b: Q): boolean => a[0] * b[1] === b[0] * a[1];
const less = (a: Q, b: Q): boolean => a[0] * b[1] < b[0] * a[1];

/** A typed or printed number, "7,20" or "1.250", as a fraction of a power of ten. */
function printed(text: string): Q {
  const [int = '', behind = ''] = text.replace(/\./g, '').split(',');
  if (!/^\d+$/.test(int + behind)) throw new Error(`not a number: ${text}`);
  return [BigInt(int + behind), 10n ** BigInt(behind.length)];
}

function read(token: string): Q {
  const f = readFrac(token);
  if (!f) return printed(token);
  return add(f.whole === null ? q(0) : printed(f.whole), q(Number(f.n), Number(f.d)));
}

const OPS: Record<string, (a: Q, b: Q) => Q> = { '+': add, '−': sub, '×': mul, ':': div, 'w:word.of': mul };
const UNITS = new Set(['l', 'm', '€']);

/** One side of a sum: a number, or two with a sign between them. */
function sideOf(tokens: string[]): Q {
  const [a, op, b, ...rest] = tokens.filter((t) => !UNITS.has(t));
  if (a === undefined || rest.length > 0) throw new Error(`cannot read ${tokens.join(' ')}`);
  if (op === undefined) return read(a);
  const f = OPS[op];
  if (!f || b === undefined) throw new Error(`cannot read ${tokens.join(' ')}`);
  return f(read(a), read(b));
}

const filled = (tokens: string[], n: number): string[] =>
  (tokens.some((t) => t.includes('?')) ? tokens : [...tokens, '=', '?']).map((t) =>
    t.replace('?', String(n).replace('.', ',')),
  );

/** True when the sum is right with this number in its box. */
function holds(tokens: string[], n: number): boolean {
  const all = filled(tokens, n);
  const at = all.indexOf('=');
  return eq(sideOf(all.slice(0, at)), sideOf(all.slice(at + 1)));
}

const isSum = (tokens: string[]): boolean =>
  !tokens.some((t) => t.includes('_') || t.startsWith('w:sk.') || t === 'w:word.or');

/** The sums that are read off a picture or compared have no equation in their tokens; the rest has. */
const READ_OFF = new Set(['frac.name', 'frac.line', 'frac.compare']);

const made = (id: string, level: number, support?: 'see' | 'bare'): Made[] =>
  [...everyExercise(FRACTION_SKILLS, SEEDS)].filter(
    (m) => m.skill.id === id && m.level === level && (!support || m.support === support),
  );

const stepAt = (ex: Exercise, i: number): ExStep => {
  const s = ex.steps.at(i);
  if (!s) throw new Error('no such step');
  return s;
};
/** The numbers of the i-th token that is a fraction or a number, as [whole, top, bottom]. */
function partsOf(token: string): [number, number, number] {
  const f = readFrac(token);
  if (!f) return [Number(token.replace(/\./g, '').replace(',', '.')), 0, 1];
  return [Number(f.whole ?? 0), Number(f.n), Number(f.d)];
}
const hcf = (a: number, b: number): number => (b === 0 ? a : hcf(b, a % b));

/** The answer as the last boxes show it: the last token with a box, filled in. */
function answerOf(ex: Exercise): [number, number, number] {
  const last = stepAt(ex, -1);
  return partsOf(filled(last.tokens, last.expected).findLast((t) => !UNITS.has(t)) as string);
}

describe('fractions, worked out again', () => {
  it('has the skills and levels of the plan', () => {
    expect(FRACTION_SKILLS.map((s) => [s.id, s.levels])).toEqual([
      ['frac.name', 3],
      ['frac.fill', 3],
      ['frac.line', 3],
      ['frac.compare', 3],
      ['frac.of', 4],
      ['frac.whole', 3],
      ['frac.mixed', 3],
      ['frac.equal', 4],
      ['frac.addsub', 5],
      ['frac.times', 5],
      ['frac.div', 3],
    ]);
  });

  it('completes a true sum with every answer, and with every small sum of a hint', () => {
    for (const { at, ex } of everyExercise(FRACTION_SKILLS, SEEDS)) {
      for (const st of ex.steps) {
        // a fraction on its own is read off a picture: there is no sum to check
        if (isSum(st.tokens) && st.tokens.length > 1)
          expect(holds(st.tokens, st.expected), `${at}: ${st.tokens.join(' ')} -> ${st.expected}`).toBe(true);
        for (const sm of st.hint.steps)
          if (isSum(sm.tokens))
            expect(holds(sm.tokens, sm.expected), `${at}: ${sm.tokens.join(' ')} -> ${sm.expected}`).toBe(
              true,
            );
      }
    }
  });

  it('checks an equation in the last step of every skill that has one', () => {
    for (const { skill, at, ex } of everyExercise(FRACTION_SKILLS, SEEDS)) {
      if (READ_OFF.has(skill.id)) continue;
      const last = stepAt(ex, -1);
      expect(isSum(last.tokens), `${at}: ${last.tokens.join(' ')}`).toBe(true);
      expect(holds(last.tokens, last.expected), at).toBe(true);
    }
  });

  it('writes a box that comes later as the number that was typed for it', () => {
    for (const { at, ex } of everyExercise(FRACTION_SKILLS, SEEDS)) {
      ex.steps.forEach((st, i) => {
        const tk = st.tokens.find((t) => t.includes('?'));
        const f = tk ? readFrac(tk) : null;
        if (!f) return;
        for (const part of ['whole', 'n', 'd'] as const) {
          if (f[part] !== '_') continue;
          // a later step asks for it
          const asked = ex.steps.slice(i + 1).some((s) => s.tokens.some((t) => readFrac(t)?.[part] === '?'));
          expect(asked, `${at}: ${tk} leaves its ${part} open`).toBe(true);
        }
        for (const part of ['whole', 'n', 'd'] as const) {
          if (f[part] !== '?') continue;
          const next = ex.steps[i + 1]?.tokens.at(-1);
          const g = next ? readFrac(next) : null;
          // the same answer, one box further
          if (g && [f.whole, f.n, f.d].includes('_') && ex.steps[i + 1]?.tokens.length === st.tokens.length)
            expect(g[part], `${at}: ${tk} then ${next}`).toBe(String(st.expected));
        }
      });
    }
  });
});

describe('the pictures', () => {
  it('stay inside themselves', () => {
    for (const { at, ex } of everyExercise(FRACTION_SKILLS, SEEDS)) {
      const m = ex.model;
      if (m?.type === 'strip') {
        expect(m.bars.length, at).toBeLessThanOrEqual(4);
        for (const b of m.bars) expect(b.marked + b.more, at).toBeLessThanOrEqual(b.parts);
        for (const n of m.notes) {
          expect(n.from, at).toBeLessThan(n.to);
          expect(n.to, at).toBeLessThanOrEqual(m.bars[0]?.parts ?? 0);
        }
      }
      if (m?.type === 'line') {
        for (const x of [...m.marks.map((k) => k.at), ...m.jumps.flatMap((j) => [j.from, j.to])]) {
          expect(x, at).toBeGreaterThanOrEqual(m.from - 1e-9);
          expect(x, at).toBeLessThanOrEqual(m.to + 1e-9);
        }
        for (const k of m.marks) if (k.frac) expect(k.at, at).toBeCloseTo(k.frac.w + k.frac.n / k.frac.d, 9);
      }
    }
  });

  it('take every number of theirs that is open, and have what the steps put in them', () => {
    for (const { at, ex } of everyExercise(FRACTION_SKILLS, SEEDS)) {
      const m = ex.model;
      const typed = new Map(ex.steps.map((s) => [s.slot, s.expected]));
      if (m?.type === 'strip')
        for (const n of m.notes) if (n.slot) expect(typed.has(n.slot), `${at}: ${n.slot}`).toBe(true);
      if (m?.type === 'table') for (const s of slotsOf(m)) expect(typed.has(s), `${at}: ${s}`).toBe(true);
      if (m?.type === 'line')
        for (const k of m.marks) {
          if (!k.slot) continue;
          if (!k.frac) expect(typed.get(k.slot), at).toBe(k.at);
          else
            for (const part of ['w', 'n', 'd'] as const)
              if (typed.has(`${k.slot}.${part}`))
                expect(typed.get(`${k.slot}.${part}`), at).toBe(k.frac[part]);
        }
    }
  });

  it('are left out when a level that has one is asked bare', () => {
    for (const { skill, level, support, at, ex } of everyExercise(FRACTION_SKILLS, 40))
      if (skill.pictured(level) && support === 'bare') expect(ex.model, at).toBeNull();
  });
});

describe('filling up, reading a line, comparing', () => {
  it('fills up to one whole', () => {
    const allowed = [
      [2, 3, 4, 5, 6],
      [5, 6, 7, 8, 9, 10],
      [3, 4, 5, 6, 8, 10],
    ];
    for (const level of [1, 2, 3])
      for (const { at, ex } of made('frac.fill', level)) {
        const last = stepAt(ex, -1);
        const given = last.tokens.find((t) => readFrac(t) && !t.includes('?')) as string;
        const [, n, d] = partsOf(given);
        expect(last.expected, at).toBe(d - n);
        expect(allowed[level - 1], at).toContain(d);
        expect(last.tokens.includes('l') || last.tokens.includes('m'), at).toBe(level === 3);
      }
  });

  it('reads the place on the line from the line itself', () => {
    for (const level of [1, 2, 3])
      for (const { at, ex } of made('frac.line', level)) {
        if (ex.model?.type !== 'line') throw new Error(`${at}: no line`);
        const place = ex.model.marks[0]?.at ?? 0;
        const w = Math.floor(place + 1e-9);
        const d = Math.round(1 / ex.model.minor);
        const n = Math.round((place - w) * d);
        expect(
          ex.steps.map((s) => s.expected),
          at,
        ).toEqual(w === 0 ? [d, n] : [w, d, n]);
        expect(n > 0 && n < d, at).toBe(true);
        if (level === 1) expect(w === 0 && d <= 8, at).toBe(true);
        if (level === 2) expect(w >= 1 && w <= 4 && d <= 5, at).toBe(true);
        if (level === 3) expect(d >= 6 && d <= 12, at).toBe(true);
      }
  });

  it('knows which fraction is the largest, or the smallest', () => {
    for (const level of [1, 2, 3])
      for (const { at, ex } of made('frac.compare', level)) {
        const last = stepAt(ex, -1);
        const [a, , c, joint] = last.tokens as [string, string, string, string];
        const [x, y] = [read(a), read(c)];
        expect(eq(x, y), at).toBe(false);
        const least = joint === 'w:sk.frac.word.least';
        const wanted = less(x, y) === least ? a : c;
        expect(filled(last.tokens, last.expected).at(-1), at).toBe(wanted);
        const [[, n1, d1], [, n2, d2]] = [partsOf(a), partsOf(c)];
        if (level === 1) expect(d1, at).toBe(d2);
        if (level === 2) expect(n1, at).toBe(n2);
        if (level === 3) {
          expect(d1, at).not.toBe(d2);
          expect(stepAt(ex, -2).expected, at).toBe(partsOf(wanted)[2]);
        }
        expect(Math.max(d1, d2), at).toBeLessThanOrEqual(level === 3 ? 12 : 8);
      }
  });
});

describe('the whole, mixed numbers, equal fractions', () => {
  it('finds the whole from a part', () => {
    const max = [100, 200, 2400];
    for (const level of [1, 2, 3])
      for (const { at, ex } of made('frac.whole', level, 'bare')) {
        const st = stepAt(ex, 0);
        const [, n, d] = partsOf(st.tokens[0] as string);
        const part = Number(st.tokens.at(-1));
        expect(st.expected * n, at).toBe(part * d);
        expect(n === 1, at).toBe(level === 1);
        expect(st.expected, at).toBeLessThanOrEqual(max[level - 1] as number);
      }
    for (const level of [1, 2, 3])
      for (const { at, ex } of made('frac.whole', level, 'see')) {
        const m = ex.model as StripModel;
        const part = m.notes.find((n) => n.n !== null);
        const b = m.bars[0];
        if (!part || !b) throw new Error(at);
        expect(stepAt(ex, -1).expected * b.marked, at).toBe((part.n ?? 0) * b.parts);
      }
  });

  it('takes the wholes out until less than a whole is left, and puts them back', () => {
    for (const level of [1, 2])
      for (const { at, ex } of made('frac.mixed', level)) {
        const [, n, d] = partsOf(stepAt(ex, 0).tokens[0] as string);
        const w = Math.floor(n / d);
        expect(
          ex.steps.map((s) => s.expected),
          at,
        ).toEqual(n % d === 0 ? [w] : [w, n % d]);
        expect(w >= 1 && w <= (level === 1 ? 4 : 9) && d <= 10, at).toBe(true);
      }
    for (const { at, ex } of made('frac.mixed', 3)) {
      const [w, n, d] = partsOf(stepAt(ex, -1).tokens[0] as string);
      expect(stepAt(ex, -1).expected, at).toBe(w * d + n);
      expect(n < d && d <= 10 && w <= 8, at).toBe(true);
    }
  });

  it('writes a fraction as small as it can be', () => {
    for (const level of [3, 4])
      for (const { at, ex, support } of made('frac.equal', level)) {
        const values = ex.steps.slice(-2).map((s) => s.expected);
        const [d = 0, n = 0] = values;
        expect(hcf(n, d), at).toBe(1);
        let given: [number, number, number];
        if (support === 'see' && level === 3) {
          const b = (ex.model as StripModel).bars[0];
          given = [0, b?.marked ?? 0, b?.parts ?? 0];
          expect(stepAt(ex, 0).expected, at).toBe(hcf(given[1], given[2]));
        } else given = partsOf(stepAt(ex, 0).tokens[0] as string);
        expect(eq(q(given[1], given[2]), q(n, d)), at).toBe(true);
        expect(given[2], at).not.toBe(d);
        if (level === 4) expect([100, 1000], at).toContain(given[2]);
        else expect(given[2], at).toBeLessThanOrEqual(24);
      }
  });

  it('keeps equal fractions within reach of the tables', () => {
    for (const level of [1, 2])
      for (const { at, ex } of made('frac.equal', level)) {
        const st = stepAt(ex, -1);
        const [f, , g] = filled(st.tokens, st.expected) as [string, string, string];
        const [d1, d2] = [partsOf(f)[2], partsOf(g)[2]];
        expect(Math.max(d1, d2), at).toBeLessThanOrEqual(level === 1 ? 12 : 40);
        expect(Math.max(d1, d2) % Math.min(d1, d2), at).toBe(0);
      }
  });
});

describe('sums with fractions', () => {
  /** The two terms and the sign of the sum an exercise is about, and what comes out. */
  const sumOf = (ex: Exercise): { terms: [number, number, number][]; op: string; value: Q } => {
    const tokens = (ex.steps[0]?.tokens ?? []).filter((t) => !UNITS.has(t));
    const [a, op, b] = tokens as [string, string, string];
    return { terms: [partsOf(a), partsOf(b)], op, value: sideOf([a, op, b]) };
  };

  it('adds and takes away as exact fractions do', () => {
    for (const level of [1, 2, 3, 4, 5])
      for (const { at, ex } of made('frac.addsub', level, 'bare')) {
        const { terms, op, value } = sumOf(ex);
        const [w, n, d] = answerOf(ex);
        expect(['+', '−'], at).toContain(op);
        expect(eq(add(q(w), q(n, d)), value), `${at}: ${ex.steps[0]?.tokens.join(' ')}`).toBe(true);
        const [d1, d2] = terms.map((t) => t[2]) as [number, number];
        if (level <= 2) expect(d1, at).toBe(d2);
        if (level === 1) expect(less(q(1), value), at).toBe(false);
        if (level === 2)
          expect(less(q(1), op === '+' ? value : read(ex.steps[0]?.tokens[0] ?? '')), at).toBe(true);
        if (level === 3) expect(d1 !== d2 && Math.max(d1, d2) % Math.min(d1, d2) === 0, at).toBe(true);
        if (level === 4) expect(Math.max(d1, d2) % Math.min(d1, d2), at).not.toBe(0);
        if (level === 5) expect(terms.some((t) => t[0] > 0) && w >= 1, at).toBe(true);
        // the common bottom number is the smallest one, and the end is as small as it can be
        if (level >= 3) {
          expect(hcf(n, d), at).toBe(1);
          if (d1 !== d2 && d1 > 1) expect(ex.steps[0]?.expected, at).toBe((d1 * d2) / hcf(d1, d2));
          expect((d1 * d2) / hcf(d1, d2), at).toBeLessThanOrEqual(20);
        }
      }
  });

  it('multiplies as exact fractions do', () => {
    for (const level of [1, 2, 3, 4, 5])
      for (const { at, ex } of made('frac.times', level, 'bare')) {
        const { terms, op, value } = sumOf(ex);
        const [w, n, d] = answerOf(ex);
        expect(op, at).toBe('×');
        expect(eq(add(q(w), q(n, d)), value), `${at}: ${ex.steps[0]?.tokens.join(' ')}`).toBe(true);
        expect(n === 0 || n < d, at).toBe(true);
        const [a, b] = terms as [[number, number, number], [number, number, number]];
        if (level <= 3) expect(a[1] === 0 && a[0] >= 2 && a[0] <= 9, at).toBe(true);
        if (level === 1) expect(b[1] === 1 && b[0] === 0, at).toBe(true);
        if (level === 2) expect(b[1] > 1 && b[0] === 0, at).toBe(true);
        if (level === 3) expect(b[0] >= 1 && b[1] >= 1, at).toBe(true);
        if (level >= 4) {
          expect(a[0] === 0 && a[2] <= 5 && b[2] <= 8, at).toBe(true);
          expect(b[0] > 0, at).toBe(level === 5);
          expect(hcf(n, d), at).toBe(1);
        }
      }
  });

  it('comes to the same with the picture: the boxes of the end are the value of the story', () => {
    for (const { at, ex } of made('frac.times', 5, 'see')) {
      const [whole, bottom, top] = ex.steps.map((s) => s.expected) as [number, number, number];
      if (ex.model?.type !== 'line') throw new Error(at);
      const [given, end] = ex.model.marks;
      const share = stepAt(ex, 0).tokens[0] as string;
      const answer = mul(read(share), read(given?.label as string));
      expect(eq(answer, add(q(whole), q(top, bottom))), at).toBe(true);
      expect(end?.frac, at).toEqual({ w: whole, n: top, d: bottom });
    }
    for (const { at, ex } of made('frac.times', 3, 'see')) {
      const [k, , each] = stepAt(ex, 2).tokens as [string, string, string];
      const [w, n, d] = answerOf(ex);
      expect(eq(mul(read(k), read(each)), add(q(w), q(n, d))), at).toBe(true);
    }
  });

  it('counts how many times a fraction fits, always a whole number of times', () => {
    for (const level of [1, 2, 3])
      for (const { at, ex } of made('frac.div', level)) {
        const st = stepAt(ex, -1);
        const [a, , b] = st.tokens as [string, string, string];
        const [x, y] = [read(a), read(b)];
        expect(eq(mul(y, q(st.expected)), x), at).toBe(true);
        expect(st.expected, at).toBeGreaterThanOrEqual(2);
        if (level === 1) expect(readFrac(a) === null && readFrac(b)?.n === '1', at).toBe(true);
        if (level === 2) expect(less(q(1), x) && st.expected <= 20, at).toBe(true);
        if (level === 3) expect(less(x, q(1)) && less(y, x), at).toBe(true);
      }
  });
});

describe('what Stip says is true of the sum', () => {
  /** The key and numbers of the line said for a typed number, or undefined when it is not named. */
  const said = (st: ExStep, typed: number) => st.slips.find((s) => s.typed === typed)?.say;
  const both = ['see', 'bare'] as const;

  it('does not speak of cutting when the pieces are shared as they are', () => {
    let seen = 0;
    for (const level of [4, 5])
      for (const { at, ex } of made('frac.times', level)) {
        const bottom = stepAt(ex, -2);
        const fits = bottom.ask?.key === 'sk.frac.part.bottom.fits';
        const keys = bottom.slips.map((s) => s.say.key);
        expect(keys, at).not.toContain(fits ? 'sk.frac.part.plus' : 'sk.frac.part.plus.fits');
        if (keys.includes('sk.frac.part.plus.fits')) seen++;
      }
    expect(seen).toBeGreaterThan(0);
  });

  it('knows that a whole number has no first fraction', () => {
    let seen = 0;
    for (const { at, ex } of made('frac.addsub', 5)) {
      const st = ex.steps.find((s) => s.ask?.key === 'sk.frac.sum.rest') as ExStep;
      const [first, , second] = st.tokens as [string, string, string];
      if (readFrac(first)) continue;
      const [, b, d] = partsOf(second);
      const keys = st.slips.map((s) => s.say.key);
      for (const key of ['sk.frac.sum.first', 'sk.frac.sum.second', 'sk.frac.sum.isminus'])
        expect(keys, at).not.toContain(key);
      expect(said(st, 0), at).toBeUndefined();
      if (st.expected === b) continue;
      expect(said(st, b), at).toEqual({ key: 'sk.frac.sum.from.whole', params: { b, d } });
      seen++;
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('names a number that was copied as copied, before anything else it could be', () => {
    for (const level of [3, 4, 5])
      for (const { at, ex } of made('frac.addsub', level)) {
        const st = stepAt(ex, 0);
        if (st.ask?.key !== 'sk.frac.common') continue;
        for (const t of [st.tokens[0], st.tokens[2]] as string[]) {
          const d = partsOf(t)[2];
          if (d !== st.expected) expect(said(st, d)?.key, `${at}: ${d}`).toBe('sk.frac.common.slip');
        }
      }
    for (const { at, ex } of made('frac.addsub', 1)) {
      const st = stepAt(ex, 0);
      const terms = st.tokens.filter((t) => readFrac(t) && !t.includes('?')).map((t) => partsOf(t)[1]);
      for (const n of terms)
        if (n !== st.expected)
          expect(['sk.frac.sum.first', 'sk.frac.sum.second'], `${at}: ${n}`).toContain(said(st, n)?.key);
    }
  });

  it('knows a fraction that was made smaller too early', () => {
    for (const { at, ex } of made('frac.times', 1)) {
      const st = stepAt(ex, 0);
      const k = Number(st.tokens[0]);
      const small = st.expected / hcf(k, st.expected);
      if (small !== st.expected && small !== k)
        expect(said(st, small)?.key, at).toBe('sk.frac.times.bottom.early');
    }
  });

  it('says which numbers were multiplied when a mixed number is put back', () => {
    for (const { at, ex } of made('frac.mixed', 3)) {
      const st = stepAt(ex, -1);
      const [w, r, d] = partsOf(st.tokens[0] as string);
      const line = st.slips.find((s) => s.say.key === 'sk.frac.mixed.back.times');
      if (line) expect([line.typed, line.say.params], at).toEqual([w * r, { w, r, d }]);
      expect(line !== undefined, at).toBe(w > 1 && r > 1 && w * r !== w + r);
    }
  });

  it('gives hints that fit the question', () => {
    for (const { at, ex } of made('frac.compare', 2)) {
      const st = stepAt(ex, 0);
      const least = st.tokens.includes('w:sk.frac.word.least');
      expect(st.hint.say?.key, at).toBe(least ? 'sk.frac.cmp.size.hint.least' : 'sk.frac.cmp.size.hint');
    }
    for (const { at, ex } of made('frac.div', 2, 'see'))
      for (const st of ex.steps) {
        const [a] = st.tokens as [string];
        if (st.ask?.key === 'sk.frac.div.rename')
          expect(st.hint.say?.key, at).toBe(
            readFrac(a) ? 'sk.frac.div.rename.hint' : 'sk.frac.div.rename.whole',
          );
      }
    // the hint for the common bottom number leaves the number itself to the player
    for (const table of [fractionsNl, fractionsEn]) expect(table['sk.frac.common.fits']).not.toContain('{b}');
    for (const { at, ex } of made('frac.addsub', 2, 'see')) {
      const [open, last] = ex.steps;
      if (ex.steps.length === 2) expect(last?.hint.say, at).not.toEqual(open?.hint.say);
    }
  });

  it('asks what the picture is about, and never the same number twice for one thought', () => {
    for (const level of [1, 2, 3, 4])
      for (const { at, ex } of made('frac.of', level, 'see')) {
        const m = ex.model as StripModel;
        expect(ex.story?.params, at).toMatchObject({ n: m.bars[0]?.marked, d: m.bars[0]?.parts });
        const whole = String(ex.story?.params?.whole);
        expect(printed(whole.replace('€ ', '')), at).toEqual(
          printed(stepAt(ex, 0).tokens[level === 4 ? 1 : 0] as string),
        );
        expect(whole.startsWith('€ '), at).toBe(level === 4);
      }
    for (const { at, ex } of made('frac.div', 3, 'see'))
      expect(new Set(ex.steps.map((s) => s.expected)).size, at).toBe(ex.steps.length);
    for (const { at, ex } of made('frac.times', 3, 'bare'))
      expect(stepAt(ex, 0).ask?.key, at).toBe('sk.frac.times.all.total');
  });

  it('draws the whole fraction on the line without writing the answer under it', () => {
    for (const { at, ex } of made('frac.mixed', 2, 'see')) {
      if (ex.model?.type !== 'line') throw new Error(at);
      expect(ex.model.numbers, at).toBe('ends');
      const last = ex.model.jumps.at(-1);
      expect(last?.to, at).toBe(ex.model.marks[0]?.at);
      expect(last?.label, at).toBeNull();
    }
  });

  it('tells stories that could happen', () => {
    for (const support of both) {
      for (const { at, ex } of made('frac.times', 3, support)) {
        const each = stepAt(ex, -1).tokens[2] as string;
        if (partsOf(each)[0] > 2) expect(ex.story?.key, at).toBe('sk.frac.times.plain');
      }
      for (const { at, ex } of made('frac.fill', 3, support)) {
        const [n, d] = [Number(ex.story?.params?.n), Number(ex.story?.params?.d)];
        if (ex.story?.key === 'sk.frac.fill.syrup') expect(3 * n, at).toBeLessThanOrEqual(d);
        expect(stepAt(ex, -1).ask?.key, at).toBe('sk.frac.top');
      }
    }
    // a route or a number of points is not a cake
    for (const level of [1, 2, 3])
      for (const { at, ex } of made('frac.whole', level, 'see'))
        expect((ex.model as StripModel).look, at).toBe('plain');
  });
});

describe('variety', () => {
  it('makes dozens of different sums at most levels, and a dozen at the smallest', () => {
    const few: string[] = [];
    const count = (skill: Skill, level: number): number => {
      const seen = new Set<string>();
      for (let seed = 0; seed < 300; seed++)
        seen.add(JSON.stringify(makeOf(skill, level, 'bare', seed).steps.map((s) => [s.tokens, s.expected])));
      return seen.size;
    };
    for (const skill of FRACTION_SKILLS) {
      if (skill.id === 'frac.name') continue;
      for (let level = 1; level <= skill.levels; level++) {
        const n = count(skill, level);
        expect(n, `${skill.id} ${level}`).toBeGreaterThanOrEqual(12);
        if (n < 24) few.push(`${skill.id} ${level}`);
      }
    }
    expect(few.length, few.join(', ')).toBeLessThanOrEqual(4);
  });
});
