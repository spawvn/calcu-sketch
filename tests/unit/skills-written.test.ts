import { describe, expect, it, vi } from 'vitest';
import { WRITTEN_SKILLS } from '../../src/core/skills/defs/written';
import type { Exercise, ExStep, WrittenModel } from '../../src/core/skills/types';
import { writtenEn, writtenNl } from '../../src/i18n/skills/written';
import { describeSkills, makeOf, SEEDS } from '../sim/skillcheck';

vi.setConfig({ testTimeout: 60_000 });

describeSkills('written sums', WRITTEN_SKILLS, { nl: writtenNl, en: writtenEn });

// ---------------------------------------------------------------------------------------------------------
// A reader of its own: sums are worked out from what is on the screen, not with the generator's functions

const read = (token: string): number => Number(token.replaceAll('.', ''));

/** Works out the tokens of a sum: × first, then + and − from the left. */
function work(tokens: readonly string[]): number {
  const list = [...tokens];
  for (let i = list.indexOf('×'); i >= 0; i = list.indexOf('×'))
    list.splice(i - 1, 3, String(read(list[i - 1] as string) * read(list[i + 1] as string)));
  let total = read(list[0] as string);
  for (let i = 1; i < list.length; i += 2) {
    const n = read(list[i + 1] as string);
    if (list[i] === '+') total += n;
    else if (list[i] === '−') total -= n;
    else throw new Error(`not a sum: ${tokens.join(' ')}`);
  }
  return total;
}

/** Checks a sum against the number asked for, wherever its box stands. */
function checkSum(tokens: readonly string[], expected: number, at: string): void {
  const text = `${at}: ${tokens.join(' ')} → ${expected}`;
  if (tokens.includes(':')) {
    const whole = read(tokens[0] as string);
    const by = read(tokens[2] as string);
    if (tokens.includes('w:sk.div.rest')) {
      expect(read(tokens[4] as string), text).toBe(Math.floor(whole / by));
      expect(expected, text).toBe(whole % by);
    } else expect(expected, text).toBe(Math.floor(whole / by));
    return;
  }
  const filled = tokens.map((t) => (t === '?' ? String(expected) : t));
  const eq = filled.indexOf('=');
  if (eq < 0) {
    expect(work(filled), text).toBe(expected);
    return;
  }
  const right = filled.slice(eq + 1);
  const value = right[0] === '−' ? -read(right[1] as string) : work(right);
  expect(work(filled.slice(0, eq)), text).toBe(value);
}

const skillOf = (id: string) => {
  const s = WRITTEN_SKILLS.find((x) => x.id === id);
  if (!s) throw new Error(id);
  return s;
};

interface Case {
  at: string;
  see: Exercise;
  bare: Exercise;
}

/** Every seed of a level, with its picture and without. The two are different sums. */
function each(id: string, level: number, check: (c: Case) => void): void {
  for (let seed = 0; seed < SEEDS + 50; seed++) {
    const skill = skillOf(id);
    check({
      at: `${id} ${level} #${seed}`,
      see: makeOf(skill, level, 'see', seed),
      bare: makeOf(skill, level, 'bare', seed),
    });
  }
}

const pictureOf = (ex: Exercise): WrittenModel => {
  if (ex.model?.type !== 'written') throw new Error('no written sum');
  return ex.model;
};

const rowsOf = (ex: Exercise): [number, number] => {
  const [a, b, ...more] = pictureOf(ex).rows;
  if (!a || !b || more.length > 0) throw new Error('two rows');
  return [a.n, b.n];
};

/** The two numbers of a sum asked bare. */
const askedOf = (ex: Exercise): [number, number] => {
  const t = (ex.steps[0] as ExStep).tokens;
  return [read(t[0] as string), read(t[2] as string)];
};

const digit = (n: number, i: number): number => Math.floor(n / 10 ** i) % 10;
const len = (n: number): number => String(n).length;
const answers = (ex: Exercise): number[] => ex.steps.map((s) => s.expected);
const slots = (ex: Exercise): (string | null)[] => ex.steps.map((s) => s.slot);

/** Into which columns something is carried when a and b are added. */
const carriesPlus = (a: number, b: number): number[] =>
  [1, 2, 3, 4, 5].filter((i) => (a % 10 ** i) + (b % 10 ** i) >= 10 ** i && i < Math.max(len(a), len(b)));

/** In which columns a − b falls short, with what was borrowed before counted in. */
const shorts = (a: number, b: number): number[] =>
  [0, 1, 2, 3, 4].filter((i) => a % 10 ** (i + 1) < b % 10 ** (i + 1));

describe('every sum on the way', () => {
  it('comes to the number asked for, in the steps and in the hints', () => {
    for (const skill of WRITTEN_SKILLS)
      for (let level = 1; level <= skill.levels; level++)
        each(skill.id, level, ({ at, see, bare }) => {
          for (const ex of [see, bare])
            for (const st of ex.steps) {
              checkSum(st.tokens, st.expected, at);
              expect(st.places).toBe(0);
              expect(st.hint.say, at).not.toBeNull();
              for (const sm of st.hint.steps) checkSum(sm.tokens, sm.expected, `${at} hint`);
            }
        });
  });

  it('has no picture when asked bare, and names a mistake wherever the whole sum is asked', () => {
    for (const skill of WRITTEN_SKILLS)
      for (let level = 1; level <= skill.levels; level++)
        each(skill.id, level, ({ at, bare }) => {
          expect(bare.model, at).toBeNull();
          expect(bare.steps[0]?.slips.length, at).toBeGreaterThan(0);
          expect(bare.steps[0]?.hint.steps.length, at).toBeGreaterThan(0);
        });
  });

  it('gives the picture the room its numbers need', () => {
    for (const skill of WRITTEN_SKILLS.slice(1))
      for (let level = 1; level <= skill.levels; level++)
        each(skill.id, level, ({ at, see }) => {
          const m = pictureOf(see);
          const all = [...m.rows.map((r) => r.n), ...m.bites.map((b) => b.n)];
          if (m.digits === 0) all.push(...answers(see));
          else if (m.op === '×') all.push(rowsOf(see)[0] * rowsOf(see)[1]);
          else if (m.op === '+') all.push(rowsOf(see)[0] + rowsOf(see)[1]);
          expect(m.width, at).toBe(Math.max(...all.map(len)));
        });
  });
});

describe('add.mental', () => {
  it('level 1: tens on and off, landing just past the hundred', () => {
    let passes = 0;
    each('add.mental', 1, ({ at, see, bare }) => {
      const [a, n] = askedOf(bare);
      expect(n % 10, at).toBe(0);
      expect(n, at).toBeLessThan(100);
      const end = bare.steps[0]?.expected ?? 0;
      expect(a > 100 && a < 1000 && end > 100 && end < 1000, at).toBe(true);
      if (Math.floor(a / 100) !== Math.floor(end / 100)) passes++;
      const line = see.model;
      if (line?.type !== 'line') throw new Error('no line');
      const [start] = line.marks;
      const total = line.jumps.reduce((s, j) => s + read((j.label ?? '').slice(2)), 0);
      const way = line.jumps[0]?.label?.startsWith('+') ? 1 : -1;
      expect(see.steps.at(-1)?.expected, at).toBe((start?.at ?? 0) + way * total);
      expect(
        line.marks.slice(1).map((m) => m.at),
        at,
      ).toEqual(answers(see));
      for (const m of line.marks) expect(m.at > line.from && m.at < line.to, at).toBe(true);
      // the answers are not written on the line
      for (const m of line.marks.slice(1)) expect(m.label, at).toBeNull();
    });
    expect(passes).toBeGreaterThan(SEEDS / 2);
  });

  it('level 2: fills up between two numbers that are close', () => {
    each('add.mental', 2, ({ at, see, bare }) => {
      const [a, b] = askedOf(bare);
      expect(bare.steps[0]?.expected, at).toBe(a - b);
      expect(a - b, at).toBeLessThanOrEqual(36);
      expect(Math.floor(a / 100), at).toBe(Math.floor(b / 100) + 1);
      const line = see.model;
      if (line?.type !== 'line') throw new Error('no line');
      const [low, via, high] = line.marks.map((m) => m.at) as [number, number, number];
      expect(answers(see), at).toEqual([via - low, high - via, high - low]);
      expect(via % 100, at).toBe(0);
      expect(low >= line.from && high <= line.to, at).toBe(true);
      for (const j of line.jumps) expect(j.label, at).toBeNull();
    });
  });

  it('level 3: one number is just under a round hundred', () => {
    each('add.mental', 3, ({ at, see, bare }) => {
      const pair = askedOf(bare);
      expect(
        pair.some((n) => n % 100 >= 97),
        at,
      ).toBe(true);
      expect(Math.max(...pair, bare.steps[0]?.expected ?? 0), at).toBeLessThan(1000);
      expect(bare.steps[0]?.hint.steps, at).toHaveLength(2);

      // with its picture: an empty number line, a round jump and a small one back
      const line = see.model;
      if (line?.type !== 'line') throw new Error('no line');
      expect(line.numbers, at).toBe('none');
      expect(slots(see), at).toEqual(['m', 's']);
      const [first, second] = see.steps as [ExStep, ExStep];
      const [big, back] = line.jumps.map((j) => (j.label ?? '').split(' ')) as [string[], string[]];
      const round = read(big[1] as string);
      const off = read(back[1] as string);
      expect(round % 100, at).toBe(0);
      expect(off, at).toBeLessThanOrEqual(3);
      expect(big[0], at).not.toBe(back[0]);
      const way = big[0] === '+' ? 1 : -1;
      const start = read(line.marks[0]?.label ?? '');
      expect(first.expected, at).toBe(start + way * round);
      expect(second.expected, at).toBe(start + way * (round - off));
      // the jumps go the way their signs say, and the small one lands between the two others
      const [j1, j2] = line.jumps as [(typeof line.jumps)[number], (typeof line.jumps)[number]];
      expect(Math.sign(j1.to - j1.from), at).toBe(way);
      expect(Math.sign(j2.to - j2.from), at).toBe(-way);
      expect(Math.abs(j2.to - j2.from), at).toBeLessThan(Math.abs(j1.to - j1.from) / 2);
      for (const m of line.marks) expect(m.at > line.from && m.at < line.to, at).toBe(true);
    });
    expect(skillOf('add.mental').pictured(3)).toBe(true);
  });
});

describe('add.written', () => {
  it('has the numbers of its level', () => {
    for (const level of [1, 2, 3, 4])
      each('add.written', level, ({ at, see, bare }) => {
        for (const [a, b] of [rowsOf(see), askedOf(bare)]) {
          const carries = carriesPlus(a, b).length;
          if (level === 2) expect(carries, at).toBe(0);
          else expect(carries, at).toBeGreaterThan(0);
          if (level < 4) {
            expect([len(a), len(b), len(a + b)], at).toEqual([3, 3, 3]);
          } else {
            expect(len(a) === 4 || len(a) === 5, at).toBe(true);
            expect(len(a) - len(b) === 0 || len(a) - len(b) === 1, at).toBe(true);
            expect(a + b, at).toBeLessThan(100_000);
          }
        }
        expect(bare.steps[0]?.expected, at).toBe(askedOf(bare)[0] + askedOf(bare)[1]);
      });
  });

  it('level 1: whole amounts from the left, then the total', () => {
    each('add.written', 1, ({ at, see }) => {
      const [a, b] = rowsOf(see);
      const line = (i: number) => (digit(a, i) + digit(b, i)) * 10 ** i;
      expect(answers(see), at).toEqual([line(2), line(1), line(0), a + b]);
      expect(slots(see), at).toEqual(['l0', 'l1', 'l2', 'a']);
      expect(pictureOf(see).form, at).toBe('kolom');
    });
  });

  it('from level 2: a column a step, with what is carried into it', () => {
    for (const level of [2, 3, 4])
      each('add.written', level, ({ at, see }) => {
        const [a, b] = rowsOf(see);
        const carries = carriesPlus(a, b);
        see.steps.forEach((st, i) => {
          const carry = carries.includes(i) ? [1] : [];
          // under a digit with nothing below it no 0 is made up, when there is something else to add
          const alone = i >= len(b) && carry.length > 0;
          const parts = [digit(a, i), ...(alone ? [] : [digit(b, i)]), ...carry];
          expect(st.tokens, at).toEqual(parts.join(' + ').split(' '));
          expect(st.slot, at).toBe(`a${i}`);
        });
        // the last digit of each column, and all of the last one, are the answer
        const last = see.steps.length - 1;
        const written = answers(see).reduce((n, v, i) => n + (i === last ? v : v % 10) * 10 ** i, 0);
        expect(written, at).toBe(a + b);
        expect(pictureOf(see).digits, at).toBe(see.steps.length);
      });
  });
});

describe('sub.written', () => {
  it('has the numbers of its level', () => {
    let overZero = 0;
    let four = 0;
    for (const level of [1, 2, 3, 4])
      each('sub.written', level, ({ at, see, bare }) => {
        for (const [a, b] of [rowsOf(see), askedOf(bare)]) {
          expect(len(a - b), at).toBe(len(a));
          const n = shorts(a, b).length;
          if (level === 1) {
            expect(
              [0, 1, 2].some((i) => digit(a, i) < digit(b, i)),
              at,
            ).toBe(true);
            expect([len(a), len(b)], at).toEqual([3, 3]);
          }
          if (level === 2) {
            expect(n, at).toBe(1);
            expect([len(a), len(b)], at).toEqual([3, 3]);
          }
          if (level === 3) {
            // short in two columns; through a zero one exchange can serve both
            expect(n, at).toBeGreaterThanOrEqual(2);
            expect(len(a), at).toBeLessThanOrEqual(4);
            expect(len(b), at).toBe(3);
            if (String(a).slice(1, -1).includes('0')) overZero++;
            if (len(a) === 4) four++;
          }
          if (level === 4) {
            expect(n, at).toBeGreaterThanOrEqual(2);
            expect(len(a) === 4 || len(a) === 5, at).toBe(true);
          }
        }
        expect(bare.steps[0]?.expected, at).toBe(askedOf(bare)[0] - askedOf(bare)[1]);
      });
    expect(overZero).toBeGreaterThan(10);
    expect(four).toBeGreaterThan(10);
  });

  it('level 1: whole amounts from the left, a shortage marked and typed without its sign', () => {
    each('sub.written', 1, ({ at, see }) => {
      const [a, b] = rowsOf(see);
      const parts = [2, 1, 0].map((i) => (digit(a, i) - digit(b, i)) * 10 ** i);
      expect(answers(see), at).toEqual([...parts.map(Math.abs), a - b]);
      expect(
        pictureOf(see).lines.map((l) => l.minus),
        at,
      ).toEqual(parts.map((p) => p < 0));
      expect(slots(see), at).toEqual(['l0', 'l1', 'l2', 'a']);
      expect(parts[0], at).toBeGreaterThan(0);
    });
  });

  it('from level 2: a digit a step, and the exchanges that make it possible', () => {
    for (const level of [2, 3, 4])
      each('sub.written', level, ({ at, see }) => {
        const [a, b] = rowsOf(see);
        const m = pictureOf(see);
        expect(answers(see), at).toEqual(see.steps.map((_, i) => digit(a - b, i)));
        expect(see.steps, at).toHaveLength(len(a));
        expect(slots(see), at).toEqual(see.steps.map((_, i) => `a${i}`));
        // replay the exchanges: the number on top stays worth the same, and each step uses what stands there
        const top = see.steps.map((_, i) => digit(a, i));
        const worth = () => top.reduce((n, d, i) => n + d * 10 ** i, 0);
        see.steps.forEach((st, i) => {
          const swap = m.swaps.find((s) => s.at === i);
          expect(swap !== undefined, at).toBe((top[i] ?? 0) < digit(b, i));
          for (const { col, n } of swap?.now ?? []) {
            expect(n, at).not.toBe(top[col]);
            top[col] = n;
          }
          expect(worth(), at).toBe(a);
          expect(
            top.every((d, k) => d >= 0 && (k === i || d <= 9 || k < i)),
            at,
          ).toBe(true);
          expect(st.tokens.join(' '), at).toBe(`${top[i]} − ${digit(b, i)}`);
        });
      });
  });
});

describe('mul.written', () => {
  it('has the numbers of its level', () => {
    for (const level of [1, 2, 3, 4, 5])
      each('mul.written', level, ({ at, see, bare }) => {
        const [top, under] = rowsOf(see);
        const [first, second] = askedOf(bare);
        for (const [m, n] of [
          [under, top],
          [first, second],
        ] as [number, number][]) {
          expect([len(m), len(n)], at).toEqual([level < 4 ? 1 : 2, level === 4 ? 2 : 3]);
          if (level === 2) for (const i of [0, 1]) expect(m * digit(n, i), at).toBeLessThan(10);
          if (level === 1 || level === 3)
            expect((m * (n % 100)) / 100 >= 1 || m * (n % 10) >= 10, at).toBe(true);
          if (level >= 4) expect(m % 10, at).toBeGreaterThan(1);
        }
        expect(bare.steps[0]?.expected, at).toBe(first * second);
      });
  });

  it('level 1: a line for each place, then the total', () => {
    each('mul.written', 1, ({ at, see }) => {
      const [n, m] = rowsOf(see);
      const parts = [2, 1, 0].map((i) => m * digit(n, i) * 10 ** i);
      expect(answers(see), at).toEqual([...parts, m * n]);
      expect(slots(see), at).toEqual(['l0', 'l1', 'l2', 'a']);
      expect(
        pictureOf(see).lines.map((l) => l.beside),
        at,
      ).toEqual(see.steps.slice(0, 3).map((s) => s.tokens));
    });
  });

  it('levels 2 and 3: a column a step, with what is carried into it', () => {
    for (const level of [2, 3])
      each('mul.written', level, ({ at, see }) => {
        const [n, m] = rowsOf(see);
        see.steps.forEach((st, i) => {
          const carry = Math.floor((m * (n % 10 ** i)) / 10 ** i);
          expect(st.expected, at).toBe(m * digit(n, i) + carry);
          expect(st.tokens.join(' '), at).toBe(`${m} × ${digit(n, i)}${carry > 0 ? ` + ${carry}` : ''}`);
          expect(st.slot, at).toBe(`a${i}`);
        });
        const last = see.steps.length - 1;
        const written = answers(see).reduce((sum, v, i) => sum + (i === last ? v : v % 10) * 10 ** i, 0);
        expect(written, at).toBe(m * n);
      });
  });

  it('levels 4 and 5: a line for the ones, a line for the tens, the total', () => {
    for (const level of [4, 5])
      each('mul.written', level, ({ at, see }) => {
        const [n, m] = rowsOf(see);
        const ones = m % 10;
        expect(answers(see), at).toEqual([ones * n, (m - ones) * n, m * n]);
        expect(slots(see), at).toEqual(['l0', 'l1', 'a']);
        // the line of the tens without its zero is a mistake Stip knows
        expect(
          see.steps[1]?.slips.map((s) => s.typed),
          at,
        ).toContain(((m - ones) * n) / 10);
      });
  });
});

describe('div.column', () => {
  it('takes the bites off one by one, counts the times, and names the rest', () => {
    for (const level of [1, 2, 3])
      each('div.column', level, ({ at, see }) => {
        const [whole, by] = rowsOf(see);
        const m = pictureOf(see);
        const times = Math.floor(whole / by);
        const rest = whole % by;
        let left = whole;
        m.bites.forEach((b, i) => {
          expect(b.n, at).toBe(b.times * by);
          // the efficient bite: the most hundreds, tens or ones that fit
          const unit = 10 ** (len(Math.floor(left / by)) - 1);
          expect(b.times, at).toBe(Math.floor(left / by / unit) * unit);
          left -= b.n;
          expect(see.steps[i]?.expected, at).toBe(left);
          expect(see.steps[i]?.slot, at).toBe(`r${i}`);
          expect(b.slot, at).toBe(`r${i}`);
        });
        expect(left, at).toBe(rest);
        expect(answers(see).slice(m.bites.length), at).toEqual(rest > 0 ? [times, rest] : [times]);
        expect(slots(see).slice(m.bites.length), at).toEqual(rest > 0 ? ['a', 'rest'] : ['a']);
        expect(m.rest, at).toBe(rest > 0 ? 'rest' : null);
        for (const t of m.table) expect(t.n, at).toBe(t.times * by);
        expect(
          m.table.map((t) => t.times),
          at,
        ).toEqual(times >= 100 ? [1, 2, 10, 5, 100] : [1, 2, 10, 5]);
      });
  });

  it('has the numbers of its level', () => {
    const bites = new Set<number>();
    for (const level of [1, 2, 3])
      each('div.column', level, ({ at, see, bare }) => {
        for (const [whole, by] of [rowsOf(see), askedOf(bare)]) {
          const quotient = Math.floor(whole / by);
          expect(len(by), at).toBe(2);
          expect(whole % by > 0, at).toBe(level === 3);
          if (level === 1) expect([len(whole), len(quotient)], at).toEqual([3, 2]);
          if (level === 2) {
            expect(len(quotient), at).toBe(3);
            expect(whole, at).toBeLessThanOrEqual(3726);
          }
          if (level === 3) expect(whole, at).toBeLessThan(6000);
        }
        const n = pictureOf(see).bites.length;
        if (level < 3) expect(n, at).toBe(level + 1);
        else bites.add(n);
        const [whole, by] = askedOf(bare);
        const rest = whole % by;
        expect(answers(bare), at).toEqual(
          rest > 0 ? [Math.floor(whole / by), rest] : [Math.floor(whole / by)],
        );
      });
    expect([...bites].sort()).toEqual([2, 3]);
  });
});

describe('the mistakes Stip knows', () => {
  /** The mistakes named in the exercises of a level, by their line. */
  const named = (id: string, level: number): Set<string> => {
    const out = new Set<string>();
    each(id, level, ({ see, bare }) => {
      for (const st of [...see.steps, ...bare.steps]) for (const s of st.slips) out.add(s.say.key);
    });
    return out;
  };

  it('are the typical ones of each sum', () => {
    expect([...named('add.written', 3)]).toEqual(
      expect.arrayContaining(['sk.add.carry.slip', 'sk.add.digit.slip', 'sk.add.carry.lost.slip']),
    );
    expect([...named('sub.written', 3)]).toEqual(
      expect.arrayContaining([
        'sk.sub.flip.slip',
        'sk.sub.paid.slip',
        'sk.sub.old.slip',
        'sk.sub.col.flip.slip',
      ]),
    );
    expect([...named('mul.written', 4)]).toEqual(
      expect.arrayContaining(['sk.mul.zero.slip', 'sk.mul.zero.lost.slip', 'sk.mul.cross.slip']),
    );
    expect([...named('div.column', 3)]).toEqual(
      expect.arrayContaining(['sk.div.count.slip', 'sk.div.last.slip', 'sk.div.rest.times.slip']),
    );
  });

  it('come to the numbers a player would get', () => {
    each('sub.written', 3, ({ at, bare }) => {
      const [a, b] = askedOf(bare);
      const flip = Number(
        [...String(a)].map((d, i) => Math.abs(+d - +(String(b).padStart(len(a), '0')[i] ?? 0))).join(''),
      );
      const slip = bare.steps[0]?.slips.find((s) => s.say.key === 'sk.sub.flip.slip');
      expect(slip?.typed, at).toBe(flip);
    });
    each('add.written', 3, ({ at, bare }) => {
      const [a, b] = askedOf(bare);
      // each column on its own, with nothing taken along
      const lost = [0, 1, 2].reduce((n, i) => {
        const col = digit(a, i) + digit(b, i);
        return n + (i === 2 ? col : col % 10) * 10 ** i;
      }, 0);
      expect(bare.steps[0]?.slips[0]?.typed, at).toBe(lost);
    });
  });
});

describe('what Stip says is true of the numbers', () => {
  const hintOf = (st: ExStep | undefined) => st?.hint.say?.key;

  it('a hint never only repeats the question', () => {
    for (const skill of WRITTEN_SKILLS)
      for (let level = 1; level <= skill.levels; level++)
        each(skill.id, level, ({ at, see, bare }) => {
          for (const st of [...see.steps, ...bare.steps])
            if (st.hint.steps.length === 1) expect(st.hint.steps[0]?.tokens, at).not.toEqual(st.tokens);
        });
  });

  it('filling up: names the minus sum, and a stop at a ten only when there is one', () => {
    each('add.mental', 2, ({ at, see, bare }) => {
      const [low, via, high] = see.model?.type === 'line' ? see.model.marks.map((m) => m.at) : [];
      expect(see.story?.params, at).toEqual({ a: high, b: low });
      expect(see.steps[2]?.ask?.params, at).toEqual({ a: high, b: low });
      const stop = Math.ceil((low ?? 0) / 10 + 0.01) * 10 < (via ?? 0);
      expect(hintOf(see.steps[0]), at).toBe(stop ? 'sk.add.fill.first.hint' : 'sk.add.fill.first.hint.near');
      expect(
        bare.steps[0]?.slips.map((s) => s.say.key),
        at,
      ).not.toContain('sk.sub.flip.slip');
    });
    for (const table of [writtenNl, writtenEn])
      for (const key of ['sk.add.fill', 'sk.add.fill.both'] as const)
        expect(table[key]).toContain('{a} − {b}');
  });

  it('adding whole amounts: passing 10 is only spoken of when the ones pass it', () => {
    each('add.written', 1, ({ at, see }) => {
      const ones = see.steps[2];
      expect(hintOf(ones), at).toBe(
        (ones?.expected ?? 0) > 10 ? 'sk.add.line.hint.ones' : 'sk.add.line.hint.small',
      );
    });
  });

  it('adding: a digit with nothing under it has its own question', () => {
    let alone = 0;
    each('add.written', 4, ({ at, see }) => {
      const [, b] = rowsOf(see);
      see.steps.forEach((st, i) => {
        const own = st.ask?.key.startsWith('sk.add.col.alone') ?? false;
        expect(own, at).toBe(i >= len(b));
        if (own) alone++;
      });
    });
    expect(alone).toBeGreaterThan(10);
  });

  it('taking away: the old digit gives the number that is named for it', () => {
    let zeros = 0;
    for (const level of [2, 3, 4])
      each('sub.written', level, ({ at, see }) => {
        const [a, b] = rowsOf(see);
        see.steps.forEach((st, i) => {
          for (const s of st.slips) {
            expect(s.typed, at).toBeLessThan(10);
            if (!s.say.key.startsWith('sk.sub.old')) continue;
            expect(s.typed, at).toBe((digit(a, i) - digit(b, i) + 10) % 10);
            expect(s.say.key === 'sk.sub.old.zero.slip', at).toBe(s.typed === 0);
            if (s.typed === 0) zeros++;
          }
        });
      });
    expect(zeros).toBeGreaterThan(10);
  });

  it('taking away: the hint speaks of a 0 when the exchange goes across one', () => {
    let across = 0;
    for (const level of [2, 3, 4])
      each('sub.written', level, ({ at, bare }) => {
        const [a, b] = askedOf(bare);
        // short at a place whose neighbour is a 0
        const zero = shorts(a, b).some((i) => digit(a, i + 1) === 0);
        expect(hintOf(bare.steps[0]), at).toBe(zero ? 'sk.sub.cijfer.hint.zero' : 'sk.sub.cijfer.hint');
        if (zero) across++;
      });
    expect(across).toBeGreaterThan(10);
  });

  it('dividing: only bites that fit are spoken of, and parts only when there are any', () => {
    for (const level of [1, 2, 3])
      each('div.column', level, ({ at, see, bare }) => {
        const [whole, by] = askedOf(bare);
        expect(hintOf(bare.steps[0]), at).toBe(whole >= 100 * by ? 'sk.div.hint' : 'sk.div.hint.tens');
        const m = pictureOf(see);
        m.bites.forEach((b, i) => {
          const st = see.steps[i];
          expect(hintOf(st) === 'sk.div.bite.hint', at).toBe((st?.hint.steps.length ?? 0) > 0);
          expect(hintOf(st) === 'sk.div.bite.hint.all', at).toBe(st?.expected === 0);
          if (st?.ask?.key !== 'sk.div.bite.table') return;
          // the bite it is made from stands in the helper table
          const { k, unit } = st.ask.params as { k: number; unit: number };
          expect(k * unit, at).toBe(b.times);
          expect(
            m.table.map((t) => t.times),
            at,
          ).toContain(unit);
        });
      });
  });
});
