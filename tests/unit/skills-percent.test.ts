import { describe, expect, it, vi } from 'vitest';
import { PERCENT_SKILLS } from '../../src/core/skills/defs/percent';
import { readFrac } from '../../src/core/skills/num';
import type { Exercise, ExStep, Skill, StripNote } from '../../src/core/skills/types';
import { fractionsEn, fractionsNl } from '../../src/i18n/skills/fractions';
import { percentEn, percentNl } from '../../src/i18n/skills/percent';
import { describeSkills, type Made, makeOf, SEEDS } from '../sim/skillcheck';

vi.setConfig({ testTimeout: 60_000 });

describeSkills('percentages', PERCENT_SKILLS, {
  nl: { ...fractionsNl, ...percentNl },
  en: { ...fractionsEn, ...percentEn },
});

/** Every answer is worked out again here in whole thousandths, from the sum and the story the player reads. */
const K = 1000;
const int = (n: number): number => Math.round(n * K);
const read = (text: string | number | undefined): number => {
  const [whole = '0', part = ''] = String(text).replace(/\./g, '').split(',');
  return Number(whole) * K + Number(part.padEnd(3, '0'));
};
const isNumber = (t: string): boolean => /^[\d.]+(,\d+)?$/.test(t);
const SIGNS = ['+', '−', '×', ':', '=', '%', '?', 'w:word.of'];

const skillOf = (id: string): Skill => {
  const s = PERCENT_SKILLS.find((x) => x.id === id);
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
const param = (ex: Exercise, name: string): number => read(ex.story?.params?.[name]);

/** Checks `a op b = c` and `p % of a = c`, in whole numbers. False when the tokens are no such sum. */
function checkSum(tokens: string[], expected: number, at: string): boolean {
  const all = tokens.includes('?') ? tokens : [...tokens, '=', '?'];
  if (all.includes('→') || all.some((t) => t.startsWith('w:') && t !== 'w:word.of')) return false;
  const text = all.filter((t) => isNumber(t) || SIGNS.includes(t));
  const value = (t: string | undefined): number => (t === '?' ? int(expected) : read(t));
  const message = `${at}: ${all.join(' ')} with ${expected}`;
  if (text[1] === '%' && text[2] === 'w:word.of') {
    // p % of a = c
    expect(value(text[5]) * 100 * K, message).toBe(value(text[0]) * value(text[3]));
    return true;
  }
  if (text.includes('w:word.of')) {
    // d of a = p %
    expect(value(text[0]) * 100 * K, message).toBe(value(text[2]) * value(text[4]));
    return true;
  }
  // 80 + 25 %: the amount and a part of it
  const plusPct = /^\S+ [+] \S+ % = \?$/.test(text.join(' '));
  if (plusPct) {
    expect(value(text[5]) * 100, message).toBe((value(text[0]) * (100 * K + value(text[2]))) / K);
    return true;
  }
  const [a, op, b, eq, c, more] = text.filter((t) => t !== '%');
  if (eq !== '=' || more !== undefined) return false;
  if (op === '+') expect(value(c), message).toBe(value(a) + value(b));
  else if (op === '−') expect(value(c), message).toBe(value(a) - value(b));
  else if (op === '×') expect(value(c) * K, message).toBe(value(a) * value(b));
  else if (op === ':') expect(value(c) * value(b), message).toBe(value(a) * K);
  else return false;
  return true;
}

const levelsOf = (s: Skill): number[] => Array.from({ length: s.levels }, (_, i) => i + 1);

describe('percentages: every sum worked out again', () => {
  it('has every plain sum and every small sum right', () => {
    let checked = 0;
    for (const skill of PERCENT_SKILLS)
      for (const { ex, at } of made(skill.id, levelsOf(skill)))
        for (const st of ex.steps) {
          if (checkSum(st.tokens, st.expected, at)) checked++;
          for (const sm of st.hint.steps)
            expect(checkSum(sm.tokens, sm.expected, `${at} hint`), `${at}: ${sm.tokens.join(' ')}`).toBe(
              true,
            );
        }
    expect(checked).toBeGreaterThan(4000);
  });

  it('draws every number over and under the strip where it belongs', () => {
    for (const skill of PERCENT_SKILLS)
      for (const { ex, at } of made(skill.id, levelsOf(skill))) {
        const model = ex.model;
        if (model?.type !== 'strip') continue;
        const worth = (n: StripNote): number =>
          n.n !== null ? int(n.n) : int(ex.steps.find((s) => s.slot === n.slot)?.expected ?? Number.NaN);
        for (const side of ['over', 'under'] as const) {
          const notes = model.notes.filter((n) => n.side === side);
          // the same scale all along the strip
          for (const n of notes)
            for (const m of notes)
              expect(worth(n) * (m.to - m.from), `${at} ${side}`).toBe(worth(m) * (n.to - n.from));
        }
        expect(model.bars[0]?.parts, at).toBeLessThanOrEqual(25);
        for (const n of model.notes) expect(n.to, at).toBeLessThanOrEqual(model.bars[0]?.parts ?? 0);
      }
  });

  it('keeps the two rows of a table in proportion', () => {
    let tables = 0;
    for (const skill of PERCENT_SKILLS)
      for (const { ex, at } of made(skill.id, levelsOf(skill))) {
        const model = ex.model;
        if (model?.type !== 'table') continue;
        tables++;
        const cols = model.cols.map((col) =>
          col.map((c) =>
            int('n' in c ? c.n : (ex.steps.find((s) => s.slot === c.slot)?.expected ?? Number.NaN)),
          ),
        );
        for (const [a = 0, b = 0] of cols) for (const [c = 0, d = 0] of cols) expect(a * d, at).toBe(b * c);
        for (const w of model.arrows) {
          const [from = 0, to = 0] = [cols[w.from]?.[0], cols[w.to]?.[0]];
          expect(w.op === '×' ? from * w.by : to * w.by, at).toBe(w.op === '×' ? to : from);
        }
      }
    expect(tables).toBeGreaterThan(400);
  });
});

describe('pct.read', () => {
  it('reads the strip and fills it up to 100%', () => {
    for (const { ex, level, at } of made('pct.read', [1, 2])) {
      if (ex.model?.type !== 'strip') throw new Error(`${at}: the strip is the question`);
      const [b] = ex.model.bars;
      if (!b) throw new Error(at);
      if (level === 1) expect(last(ex).expected * b.parts, at).toBe(b.marked * 100);
      else {
        expect(last(ex).expected * 20, at).toBe((20 - b.marked - b.more) * 100);
        expect(last(ex).expected, at).toBe(100 - (param(ex, 'a') + param(ex, 'b')) / K);
        expect(last(ex).expected, at).toBeGreaterThan(0);
      }
    }
  });
});

describe('pct.of', () => {
  const PCTS = [
    [50, 25, 10],
    [20, 75, 30, 40, 60, 70, 80, 90, 5, 15],
    [2, 3, 4, 6, 7, 8, 9, 12, 13],
    [2.5, 12.5, 49, 51],
  ];

  it('takes the percentages of its level', () => {
    for (const { ex, level, at } of made('pct.of', [1, 2, 3, 4])) {
      const st = last(ex);
      const see = ex.story?.params;
      const pct = see ? param(ex, 'pct') : read(st.tokens[0]);
      const whole = read(
        see ? String(see.amount).replace('€ ', '') : (st.tokens.filter(isNumber)[1] as string),
      );
      expect(PCTS[level - 1], at).toContain(pct / K);
      expect(int(st.expected) * 100 * K, at).toBe(pct * whole);
      expect(whole, at).toBeLessThanOrEqual(10_000 * K);
      expect(whole, at).not.toBe(100 * K);
    }
  });
});

describe('pct.part', () => {
  it('says how many out of a hundred', () => {
    for (const { ex, level, at } of made('pct.part', [1, 2, 3])) {
      const [piece, whole] = [Number(ex.story?.params?.part), Number(ex.story?.params?.whole)];
      const st = last(ex);
      expect(int(st.expected) * whole, at).toBe(piece * 100 * K);
      expect(piece < whole, at).toBe(true);
      if (level < 3) expect(Number.isInteger(st.expected), at).toBe(true);
      const f = st.tokens.map(readFrac).find(Boolean);
      if (f) expect([Number(f.n), Number(f.d)], at).toEqual([piece, whole]);
      // out of 100 the answer would stand in the story
      expect(whole, at).not.toBe(100);
    }
  });

  it('says where a typed number stands: in the fraction, or in the story', () => {
    let fractions = 0;
    for (const { ex, at } of made('pct.part', [1, 2, 3])) {
      const isFrac = ex.story?.key === 'sk.pct.part.frac';
      if (isFrac) fractions++;
      const { part, whole } = ex.story?.params ?? {};
      for (const sl of last(ex).slips) {
        if (!sl.say.key.startsWith('sk.pct.part.number')) continue;
        expect([part, whole], at).toContain(sl.typed);
        expect(sl.say.key, at).toBe(isFrac ? 'sk.pct.part.number.frac' : 'sk.pct.part.number');
      }
    }
    expect(fractions).toBeGreaterThan(10);
    for (const texts of [percentNl, percentEn]) {
      expect(texts['sk.pct.part.number.frac']).not.toMatch(/verhaal|story/);
      expect(texts['sk.pct.part.frac']).toContain('{part}/{whole}');
    }
  });

  it('speaks of one ball or bicycle as one', () => {
    for (const { ex, at } of made('pct.part', [1, 2, 3])) {
      if (ex.story?.key === 'sk.pct.part.frac') continue;
      expect(ex.story?.key.endsWith('.one'), at).toBe(ex.story?.params?.part === 1);
    }
  });
});

describe('pct.price', () => {
  it('pays the old price less the discount', () => {
    const PCTS = [
      [10, 20, 25, 50],
      [5, 15, 30],
      [5, 10, 15, 20, 25, 50],
    ];
    for (const { ex, level, at } of made('pct.price', [1, 2, 3])) {
      const [old, pct] = [param(ex, 'old'), Number(ex.story?.params?.pct)];
      expect(int(last(ex).expected) * 100, at).toBe(old * (100 - pct));
      expect(PCTS[level - 1], at).toContain(pct);
      expect(last(ex).places, at).toBe(2);
      // whole euros first; at level 3 there are always cents in the new price
      expect(Number.isInteger(last(ex).expected), at).toBe(level < 3);
      expect(old, at).toBeLessThanOrEqual(400 * K);
      expect(old, at).toBeGreaterThanOrEqual(15 * K);
      // money in the picture has two places or none
      if (ex.model?.type === 'strip')
        for (const n of ex.model.notes) if (n.unit === '€') expect([0, 2], at).toContain(n.places);
      // giving the discount is the mistake to catch, unless it is as much as the new price
      if (pct !== 50)
        expect(
          last(ex).slips.map((s) => int(s.typed) * 100),
          at,
        ).toContain(old * pct);
    }
  });
});

describe('pct.rate', () => {
  it('compares the difference with the old price', () => {
    for (const { ex, level, at } of made('pct.rate', [1, 2, 3])) {
      const [old, now] = [param(ex, 'old'), param(ex, 'now')];
      expect(last(ex).expected * old, at).toBe(Math.abs(old - now) * 100);
      expect(now > old, at).toBe(level === 3);
      expect(old >= 20 * K && old <= 600 * K, at).toBe(true);
      expect(old, at).not.toBe(100 * K);
      expect(last(ex).expected % 5, at).toBe(0);
    }
  });
});

describe('pct.over', () => {
  it('counts the old amount as 100% and the rest on top of it', () => {
    for (const { ex, at } of made('pct.over', [1, 3])) {
      const [old, pct] = [param(ex, 'old'), Number(ex.story?.params?.pct)];
      expect(int(last(ex).expected) * 100, at).toBe(old * (100 + pct));
    }
    for (const { ex, at } of made('pct.over', [2])) {
      const [pct, whole] = last(ex).tokens.filter(isNumber).map(read) as [number, number];
      expect(int(last(ex).expected) * 100 * K, at).toBe(pct * whole);
      expect(pct, at).toBeGreaterThan(100 * K);
      expect(whole, at).not.toBe(100 * K);
      // there is no old amount here that grows
      expect(
        last(ex).slips.map((s) => s.say.key),
        at,
      ).not.toContain('sk.pct.over.number');
    }
  });
});

describe('pct.total', () => {
  it('goes back to the whole', () => {
    for (const { ex, level, at } of made('pct.total', [1, 2])) {
      const [part, pct] = [param(ex, 'part'), Number(ex.story?.params?.pct)];
      expect(int(last(ex).expected) * pct, at).toBe(part * 100);
      expect(100 % pct === 0, at).toBe(level === 1 || pct === 4);
    }
    for (const { ex, at } of made('pct.total', [3])) {
      const [now, pct] = [param(ex, 'now'), Number(ex.story?.params?.pct)];
      expect(int(last(ex).expected) * (100 - pct), at).toBe(now * 100);
      expect(last(ex).expected, at).toBeLessThanOrEqual(600);
      expect(last(ex).expected, at).toBeGreaterThanOrEqual(20);
    }
  });
});

describe('pct.offer', () => {
  const paidOf = (ex: Exercise): [take: number, half: number] => {
    const p = ex.story?.params ?? {};
    return [Number(p.take), Math.round(Number(p.paid) * 2)];
  };

  it('knows the discount: the free part of everything taken home', () => {
    for (const { ex, at } of made('pct.offer', [1])) {
      const [take, half] = paidOf(ex);
      expect(last(ex).expected * 2 * take, at).toBe((2 * take - half) * 100);
    }
  });

  it('knows what is paid: only the paid ones of every group', () => {
    for (const { ex, at } of made('pct.offer', [2])) {
      const [take, half] = paidOf(ex);
      const count = Number(ex.story?.params?.count);
      expect(count % take, at).toBe(0);
      expect(int(last(ex).expected) * 2 * take, at).toBe(count * half * param(ex, 'price'));
    }
  });

  it('says that every second one is half the price when there are more than two', () => {
    for (const { ex, at } of made('pct.offer', [2]))
      if (ex.story?.key === 'sk.pct.offer.buy.half')
        expect(Number(ex.story.params?.count), at).toBeGreaterThan(2);
    expect(percentNl['sk.pct.offer.buy.half']).toContain('elke tweede');
    expect(percentEn['sk.pct.offer.buy.half']).toContain('every second one');
  });
});
