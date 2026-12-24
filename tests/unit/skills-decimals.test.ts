import { describe, expect, it, vi } from 'vitest';
import { DECIMAL_SKILLS } from '../../src/core/skills/defs/decimals';
import { readFrac } from '../../src/core/skills/num';
import type { Exercise, ExStep, Skill } from '../../src/core/skills/types';
import { decimalsEn, decimalsNl } from '../../src/i18n/skills/decimals';
import { describeSkills, type Made, makeOf, SEEDS } from '../sim/skillcheck';

vi.setConfig({ testTimeout: 60_000 });

describeSkills('decimals', DECIMAL_SKILLS, { nl: decimalsNl, en: decimalsEn });

/** Every answer is worked out again here in whole millionths, from the sum as the player reads it. */
const M = 1_000_000;
const int = (n: number): number => Math.round(n * M);
const read = (text: string): number => {
  const [whole = '0', part = ''] = text.replace(/\./g, '').split(',');
  return Number(whole) * M + Number(part.padEnd(6, '0'));
};
const isNumber = (t: string): boolean => /^[\d.]+(,\d+)?$/.test(t);

const skillOf = (id: string): Skill => {
  const s = DECIMAL_SKILLS.find((x) => x.id === id);
  if (!s) throw new Error(`no skill ${id}`);
  return s;
};

function* made(id: string, levels: number[]): Generator<Made> {
  const skill = skillOf(id);
  for (const level of levels)
    for (const support of ['see', 'bare'] as const)
      for (let seed = 0; seed < SEEDS; seed++)
        yield {
          skill,
          level,
          support,
          seed,
          at: `${id} ${level} ${support} #${seed}`,
          ex: makeOf(skill, level, support, seed),
        };
}

const last = (ex: Exercise): ExStep => ex.steps.at(-1) as ExStep;
const param = (ex: Exercise, name: string): number => read(String(ex.story?.params?.[name]));

/** Checks `a op b = c` in whole numbers. False when the tokens are no such sum. */
function checkSum(tokens: string[], expected: number, at: string): boolean {
  const all = tokens.includes('?') ? tokens : [...tokens, '=', '?'];
  const bare = all
    .filter((t) => isNumber(t) || ['+', '−', '×', ':', '=', '?'].includes(t))
    .map((t) => (t === '?' ? int(expected) : isNumber(t) ? read(t) : t));
  if (all.some((t) => /^[fw]:/.test(t) || [';', '<', '≈'].includes(t))) return false;
  const [a, op, b, eq, c] = bare;
  if (
    bare.length !== 5 ||
    eq !== '=' ||
    typeof a !== 'number' ||
    typeof b !== 'number' ||
    typeof c !== 'number'
  )
    return false;
  const message = `${at}: ${all.join(' ')} with ${expected}`;
  if (op === '+') expect(c, message).toBe(a + b);
  else if (op === '−') expect(c, message).toBe(a - b);
  else if (op === '×') expect(BigInt(c) * BigInt(M), message).toBe(BigInt(a) * BigInt(b));
  else if (op === ':') expect(BigInt(c) * BigInt(b), message).toBe(BigInt(a) * BigInt(M));
  else return false;
  return true;
}

describe('decimals: every sum worked out again', () => {
  it('has every plain sum and every small sum right', () => {
    let checked = 0;
    for (const skill of DECIMAL_SKILLS)
      for (const { ex, at } of made(
        skill.id,
        Array.from({ length: skill.levels }, (_, i) => i + 1),
      ))
        for (const st of ex.steps) {
          if (checkSum(st.tokens, st.expected, at)) checked++;
          for (const sm of st.hint.steps) if (checkSum(sm.tokens, sm.expected, `${at} hint`)) checked++;
        }
    expect(checked).toBeGreaterThan(5000);
  });

  it('dec.addsub, dec.shift, dec.times and dec.div ask nothing but plain sums', () => {
    for (const id of ['dec.addsub', 'dec.shift', 'dec.times', 'dec.div'])
      for (const { ex, at } of made(
        id,
        Array.from({ length: skillOf(id).levels }, (_, i) => i + 1),
      ))
        for (const st of ex.steps) expect(checkSum(st.tokens, st.expected, at), at).toBe(true);
  });
});

describe('dec.read', () => {
  it('knows what each digit is worth', () => {
    for (const { ex, level, at } of made('dec.read', [1, 2, 3])) {
      const st = last(ex);
      const tokens = st.tokens;
      const typed = int(st.expected);
      if (level === 1) {
        if (ex.story) {
          const amount = param(ex, 'amount');
          expect(typed / M, at).toBe((amount % M) / 10_000);
          if (ex.steps.length === 2) expect(ex.steps[0]?.expected, at).toBe(Math.floor(amount / M));
          expect(amount, at).toBeLessThan(21 * M);
        } else expect(typed, at).toBe(Number(tokens[0]) * M + Number(tokens[3]) * 10_000);
      } else if (ex.story) {
        const text = String(ex.story.params?.n);
        const digit = String(st.ask?.params?.digit);
        const behind = text.split(',')[1] as string;
        expect(text.split(digit), at).toHaveLength(2);
        expect(typed, at).toBe((Number(digit) * M) / 10 ** (behind.indexOf(digit) + 1));
        expect(behind, at).toHaveLength(level);
      } else if (tokens[1]?.startsWith('w:')) {
        const size = { 'w:word.tenths': 10, 'w:word.hundredths': 100, 'w:word.thousandths': 1000 }[tokens[1]];
        expect(typed * (size as number), at).toBe(Number(tokens[0]) * M);
      } else
        expect(typed, at).toBe(
          tokens
            .filter(isNumber)
            .map(read)
            .reduce((a, b) => a + b, 0),
        );
    }
  });
});

describe('dec.line', () => {
  it('puts the number where its mark is, and never prints it on the line', () => {
    for (const { ex, level, at } of made('dec.line', [1, 2, 3])) {
      const st = last(ex);
      const model = ex.model;
      if (model?.type !== 'line') throw new Error(`${at}: a line is read from a line`);
      const m = model.marks.find((x) => x.slot === st.slot);
      expect(m?.at, at).toBe(st.expected);
      expect([model.from, model.to], at).not.toContain(st.expected);
      expect(st.expected, at).toBeGreaterThan(model.from);
      expect(st.expected, at).toBeLessThan(model.to);
      // the mark lies on a small tick
      expect(int(st.expected) % int(model.minor), at).toBe(0);
      expect(int(st.expected) % (M / 10 ** level), at).toBe(0);
      const [a, , b, , c] = st.tokens;
      if (st.tokens.length === 1) continue;
      if (c === '?') expect(int(st.expected), at).toBe(2 * read(b as string) - read(a as string));
      else expect(2 * int(st.expected), at).toBe(read(a as string) + read(c as string));
    }
  });
});

describe('dec.compare', () => {
  it('asks for the one that is largest, smallest or nearest, and names the other two', () => {
    for (const { ex, level, at } of made('dec.compare', [1, 2, 3])) {
      const st = last(ex);
      const texts = ['a', 'b', 'c'].map((k) => String(ex.story?.params?.[k]));
      const values = texts.map(read);
      const key = st.ask?.key;
      const goal = Number(st.ask?.params?.goal) * M;
      const off = values.map((v) => Math.abs(v - goal));
      const right =
        key === 'sk.dec.compare.most'
          ? Math.max(...values)
          : key === 'sk.dec.compare.least'
            ? Math.min(...values)
            : values[off.indexOf(Math.min(...off))];
      expect(int(st.expected), at).toBe(right);
      expect(new Set(values).size, at).toBe(3);
      if (key === 'sk.dec.compare.near') expect(new Set(off).size, at).toBe(3);
      expect(st.slips.map((s) => int(s.typed)).sort(), at).toEqual(values.filter((v) => v !== right).sort());
      const lengths = texts.map((t) => t.split(',')[1]?.length ?? 0);
      if (level === 1) expect(new Set(lengths).size, at).toBe(1);
      else expect(new Set(lengths).size, at).toBeGreaterThan(1);
      expect(Math.max(...lengths), at).toBeLessThanOrEqual(level === 1 ? 2 : level);
      if (level === 3) expect(Math.max(...lengths), at).toBe(3);
    }
  });
});

describe('dec.addsub', () => {
  it('stays in its numbers, and the story and the written sum have the same ones', () => {
    for (const { ex, level, support, at } of made('dec.addsub', [1, 2, 3, 4])) {
      const st = last(ex);
      if (level === 1) expect(st.expected, at).toBeLessThan(13);
      if (level === 2) {
        const [a, b] = [param(ex, 'a'), param(ex, 'b')];
        const plus = ex.story?.key === 'sk.dec.addsub.buy';
        expect(int(st.expected), at).toBe(plus ? a + b : a - b);
        expect(st.places, at).toBe(2);
        expect(int(st.expected) % 50_000, at).toBe(0);
        expect(Math.max(a, b), at).toBeLessThan(25 * M);
      }
      if (level < 3) continue;
      const numbers = st.tokens.filter(isNumber);
      const lengths = numbers.map((n) => n.split(',')[1]?.length ?? 0);
      if (level === 3) expect(lengths, at).toEqual([2, 2]);
      else expect(lengths[0], at).not.toBe(lengths[1]);
      if (support === 'bare') continue;
      if (ex.model?.type !== 'written') throw new Error(`${at}: a written sum`);
      expect(
        ex.model.rows.map((r) => Math.round(r.n * M)),
        at,
      ).toEqual(numbers.map(read));
      const places = ex.model.places;
      for (const row of ex.model.rows) expect(row.places, at).toBe(places);
      expect(ex.model.width, at).toBeGreaterThanOrEqual(st.expected.toFixed(places).replace('.', '').length);
    }
  });
});

describe('dec.shift', () => {
  it('uses the factors of its level', () => {
    for (const { ex, level, at } of made('dec.shift', [1, 2, 3])) {
      const [a, op, by] = last(ex).tokens;
      if (level === 1) expect([op, ['10', '100'].includes(by as string)], at).toEqual(['×', true]);
      if (level === 2) expect([op, ['10', '100'].includes(by as string)], at).toEqual([':', true]);
      const places = Math.max(
        (a as string).split(',')[1]?.length ?? 0,
        last(ex).expected.toString().split('.')[1]?.length ?? 0,
      );
      if (level === 3) expect(by === '1000' || places === 3, at).toBe(true);
      expect(places, at).toBeLessThanOrEqual(3);
    }
  });
});

describe('dec.times and dec.div', () => {
  it('gives the product and the quotient without commas, and an estimate that is near', () => {
    for (const { ex, support, at } of made('dec.times', [3])) {
      const p = ex.story?.params ?? {};
      expect(Number(p.a) * Number(p.b), at).toBe(read(String(p.product)) / M);
      const st = last(ex);
      const digits = String(int(st.expected)).replace(/0+$/, '');
      expect(digits, at).toBe(String(read(String(p.product)) / M).replace(/0+$/, ''));
      if (support !== 'see') continue;
      const about = ex.steps[0]?.expected as number;
      expect(about / st.expected, at).toBeGreaterThan(0.45);
      expect(about / st.expected, at).toBeLessThan(2.2);
    }
    for (const { ex, support, at } of made('dec.div', [4])) {
      const p = ex.story?.params ?? {};
      expect(Number(p.b) * Number(p.q), at).toBe(read(String(p.a)) / M);
      const st = last(ex);
      expect(int(st.expected) * 10, at).toBe(Number(p.q) * M);
      if (support === 'see')
        expect(Math.abs((ex.steps[0]?.expected as number) - st.expected) / st.expected, at).toBeLessThan(0.3);
    }
  });

  it('multiplies and divides prices and small decimals', () => {
    for (const { ex, level, support, at } of made('dec.times', [1, 2])) {
      const st = last(ex);
      const n = Number(ex.story?.params?.n ?? st.tokens[0]);
      const each =
        level === 1
          ? param(ex, 'price')
          : support === 'see'
            ? param(ex, 'unit')
            : read(st.tokens[2] as string);
      expect(int(st.expected), at).toBe(n * each);
      expect(n >= 2 && n <= 9, at).toBe(true);
      expect(each, at).toBeLessThan(13 * M);
    }
    for (const { ex, at } of made('dec.div', [1, 2])) {
      expect(int(last(ex).expected) * Number(ex.story?.params?.n), at).toBe(param(ex, 'total'));
    }
    for (const { ex, at } of made('dec.div', [3])) {
      const n = last(ex).expected;
      expect(n * param(ex, 'b'), at).toBe(param(ex, 'a'));
      expect(Number.isInteger(n) && n >= 3 && n <= 20, at).toBe(true);
    }
  });
});

describe('dec.round', () => {
  it('goes to the nearest one, and up from the middle', () => {
    for (const { ex, level, support, at } of made('dec.round', [1, 2, 3])) {
      const st = last(ex);
      const v = read(st.tokens[0] as string);
      const unit = M / 10 ** (level - 1);
      const low = v - (v % unit);
      const right = (v % unit) * 2 >= unit ? low + unit : low;
      expect(int(st.expected), at).toBe(right);
      expect(v % unit, at).not.toBe(0);
      if (support === 'see') {
        expect((v % unit) * 2, at).not.toBe(unit);
        expect(
          ex.steps.slice(0, 2).map((s) => int(s.expected)),
          at,
        ).toEqual([low, low + unit]);
        if (ex.model?.type === 'line') expect([ex.model.from, ex.model.to], at).not.toContain(st.expected);
      }
    }
  });
});

describe('dec.frac', () => {
  const BOTTOMS = [
    [10, 100],
    [2, 4, 5],
    [2, 4, 5],
    [8, 20, 25, 50],
  ];

  it('is as large on both sides of the equals sign', () => {
    for (const { ex, level, at } of made('dec.frac', [1, 2, 3, 4])) {
      for (const st of ex.steps) {
        const [left, , right] = st.tokens;
        const worth = (t: string): [number, number] => {
          if (t === '?') return [int(st.expected), 1];
          const f = readFrac(t);
          if (!f) return [read(t), 1];
          const top = f.n === '?' ? st.expected : Number(f.n);
          return [(Number(f.whole ?? 0) * Number(f.d) + top) * M, Number(f.d)];
        };
        const [a, da] = worth(left as string);
        const [b, db] = worth(right as string);
        expect(a * db, `${at}: ${st.tokens.join(' ')} with ${st.expected}`).toBe(b * da);
      }
      const f = last(ex).tokens.map(readFrac).find(Boolean);
      const seen = ex.steps.flatMap((s) => s.tokens.map(readFrac)).filter(Boolean);
      expect(
        seen.some((x) => BOTTOMS[level - 1]?.includes(Number(x?.d))),
        `${at}: ${f?.d}`,
      ).toBe(true);
    }
  });
});

describe('decimals: what Stip says is true of the sum', () => {
  const levelsOf = (id: string): number[] => Array.from({ length: skillOf(id).levels }, (_, i) => i + 1);

  it('dec.read never counts the empty places, for there can be two', () => {
    let two = 0;
    for (const { ex } of made('dec.read', [3])) {
      const st = last(ex);
      if (!st.slips.some((s) => s.say.key === 'sk.dec.read.build.gap')) continue;
      if (/,00[1-9]/.test(String(st.expected).replace('.', ','))) two++;
    }
    expect(two).toBeGreaterThan(0);
    expect(decimalsNl['sk.dec.read.build.gap']).not.toMatch(/één plaats|zet daar/i);
    expect(decimalsEn['sk.dec.read.build.gap']).not.toMatch(/one place|put a 0 there/i);
  });

  it('dec.div speaks of leaving out a comma only when there is one', () => {
    let whole = 0;
    for (const { ex, level, support, at } of made('dec.div', [1, 2])) {
      if (support === 'bare') continue;
      const st = ex.steps[1] as ExStep;
      const [y, n] = st.tokens.filter(isNumber) as [string, string];
      const keys = [st.hint.say?.key, ...st.slips.map((s) => s.say.key)];
      if (y.includes(',')) {
        expect(keys, at).toEqual(['sk.dec.div.part.hint', 'sk.dec.div.part.slip']);
        continue;
      }
      whole++;
      const key = level === 1 ? 'sk.dec.div.totenths' : 'sk.dec.div.tocents';
      expect(keys, at).toEqual([`${key}.hint`, `${key}.slip`]);
      // 4 is 40 tenths, and 40 : 5 is the answer in tenths
      const size = level === 1 ? 10 : 100;
      expect(st.hint.say?.params, at).toEqual({ y, t: Number(y) * size, n: Number(n) });
      expect(int(st.expected) * Number(n), at).toBe(Number(y) * M);
    }
    expect(whole).toBeGreaterThan(5);
  });

  it('dec.addsub says that the parts were turned round only when they were', () => {
    const seen = { turned: 0, added: 0 };
    for (const { ex, at } of made('dec.addsub', levelsOf('dec.addsub')))
      for (const st of ex.steps) {
        if (!st.tokens.includes('−')) continue;
        const [a, b] = st.tokens.filter(isNumber).map(read) as [number, number];
        for (const s of st.slips) {
          const typed = int(s.typed);
          expect(typed, `${at}: the number it began with`).not.toBe(a);
          if (s.say.key === 'sk.dec.addsub.turned') {
            seen.turned++;
            expect(a % M, at).toBeGreaterThan(0);
            expect(a % M, at).toBeLessThan(b % M);
            expect(typed % M, at).toBe((b % M) - (a % M));
          }
          if (s.say.key === 'sk.dec.addsub.added') {
            seen.added++;
            expect(a % M, at).toBe(0);
            expect(typed, at).toBe(a - (b - (b % M)) + (b % M));
            expect(read(String(s.say.params?.part).replace('€ ', '')), at).toBe(b % M);
          }
        }
      }
    expect(seen.turned).toBeGreaterThan(20);
    expect(seen.added).toBeGreaterThan(5);
  });

  it('never gives the sum itself as one of its smaller sums', () => {
    for (const skill of DECIMAL_SKILLS)
      for (const { ex, at } of made(skill.id, levelsOf(skill.id)))
        for (const st of ex.steps) {
          const asked = st.tokens.filter((t) => t !== '=' && t !== '?');
          const own = asked.at(-1) === '€' ? asked.slice(0, -1) : asked;
          for (const sm of st.hint.steps) expect(sm.tokens, at).not.toEqual(own);
          const f = own.length === 1 ? readFrac(own[0] as string) : null;
          if (f && !f.whole)
            for (const sm of st.hint.steps.slice(-1)) expect(sm.tokens, at).not.toEqual([f.n, ':', f.d]);
        }
  });

  it('has prices that fit the things, two different ones in a sum, and jumps in twos with money', () => {
    for (const { ex, support, at } of made('dec.addsub', [2])) {
      if (support === 'see') expect(ex.steps, at).toHaveLength(2);
      const { thing, other } = ex.story?.params ?? {};
      if (thing) expect(thing, at).not.toBe(other);
    }
    for (const [id, name] of [
      ['dec.read', 'amount'],
      ['dec.times', 'price'],
    ] as const)
      for (const { ex, at } of made(id, [1])) {
        if (!ex.story) continue;
        const price = param(ex, name) / M;
        if (/pen|notebook/.test(String(ex.story.params?.thing))) expect(price, at).toBeLessThan(5);
        if (/abook$/.test(String(ex.story.params?.thing))) expect(price, at).toBeGreaterThan(5);
      }
  });
});
