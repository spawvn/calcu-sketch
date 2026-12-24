/**
 * Measuring, checked from the outside: every answer is worked out again from what the player sees (the sum,
 * the story, the figure's own corners), in whole numbers of the smallest unit.
 */
import { describe, expect, it, vi } from 'vitest';
import { createRng } from '../../src/core/rng';
import { MEASURE_SKILLS } from '../../src/core/skills/defs/measure';
import { readFrac } from '../../src/core/skills/num';
import type { ClockModel, Exercise, ExStep, GridModel, StairsModel } from '../../src/core/skills/types';
import { measureEn, measureNl } from '../../src/i18n/skills/measure';
import { describeSkills, everyExercise, SEEDS } from '../sim/skillcheck';

vi.setConfig({ testTimeout: 60_000 });

describeSkills('measuring', MEASURE_SKILLS, { nl: measureNl, en: measureEn });

const skill = (id: string) => {
  const found = MEASURE_SKILLS.find((s) => s.id === id);
  if (!found) throw new Error(id);
  return found;
};
const all = (id: string, seeds = SEEDS) => everyExercise([skill(id)], seeds);
const last = (ex: Exercise): ExStep => ex.steps[ex.steps.length - 1]!;

/** A number as it is printed, in whole thousandths: "2,37" is 2370. */
function milli(text: string): number {
  const [int = '0', frac = ''] = text.replaceAll('.', '').split(',');
  return Number(int) * 1000 + Number(frac.padEnd(3, '0'));
}
const isNumber = (t: string) => /^\d[\d.]*(,\d+)?$/.test(t);
const plain = (t: string | number | undefined): number => milli(String(t)) / 1000;

/** Every unit in the smallest one of its kind: mm, mg, ml (cm³), cm², seconds. */
const UNIT: Record<string, number> = {
  km: 1_000_000,
  hm: 100_000,
  dam: 10_000,
  m: 1000,
  dm: 100,
  cm: 10,
  mm: 1,
  ton: 1_000_000_000,
  kg: 1_000_000,
  hg: 100_000,
  dag: 10_000,
  g: 1000,
  mg: 1,
  l: 1000,
  dl: 100,
  cl: 10,
  ml: 1,
  'm³': 1_000_000,
  'dm³': 1000,
  'cm³': 1,
  'km²': 10_000_000_000,
  'hm²': 100_000_000,
  ha: 100_000_000,
  'dam²': 1_000_000,
  are: 1_000_000,
  'm²': 10_000,
  'dm²': 100,
  'cm²': 1,
  'w:word.hour': 3600,
  'w:word.min': 60,
  'w:word.sec': 1,
};

/** Adds up an amount with units (3,8 km + 1025 m; 2 m 5 cm), in thousandths of the smallest unit. */
function amount(tokens: string[]): number {
  let out = 0;
  let sign = 1;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]!;
    if (t === '+') sign = 1;
    else if (t === '−') sign = -1;
    else {
      const f = readFrac(t);
      const n = f ? Number(f.whole) * 1000 + (Number(f.n) * 1000) / Number(f.d) : milli(t);
      const unit = UNIT[tokens[++i] ?? ''];
      if (unit === undefined) throw new Error(`no unit in ${tokens.join(' ')}`);
      out += sign * n * unit;
    }
  }
  return out;
}

/** A sum of plain numbers from left to right, times and shares first. */
function work(tokens: string[]): number {
  let out = 0;
  let sign = 1;
  let term = Number.NaN;
  let op = '';
  for (const t of tokens) {
    if (t === '+' || t === '−') {
      out += sign * term;
      term = Number.NaN;
      sign = t === '+' ? 1 : -1;
    } else if (t === '×' || t === ':') op = t;
    else {
      const n = plain(t);
      term = Number.isNaN(term) ? n : op === '×' ? term * n : term / n;
    }
  }
  return out + sign * term;
}

/** Checks a step whose tokens say everything: either plain numbers, or one amount in another unit. */
function checkStep(st: ExStep, at: string): void {
  const eq = st.tokens.indexOf('=');
  if (eq < 0) return;
  const left = st.tokens.slice(0, eq);
  const right = st.tokens.slice(eq + 1);
  const what = `${at}: ${st.tokens.join(' ')}`;
  if (left.every((t) => isNumber(t) || /^[+−×:]$/.test(t)))
    expect(Math.abs(work(left) - st.expected), what).toBeLessThan(1e-6);
  else if (
    left.some((t) => /^\d\d:\d\d$/.test(t)) ||
    left[0]?.startsWith('w:') ||
    /^[:×]$/.test(left[2] ?? '')
  )
    return; // times, words and shares have their own checks
  else {
    const box = right.indexOf('?');
    const unit = UNIT[right[box + 1] ?? ''];
    if (unit === undefined) throw new Error(what);
    const given = right.slice(0, box);
    const rest = right.slice(box + 2);
    const sofar = given.length ? amount(given) : 0;
    const goal = amount(left) - sofar;
    if (rest.length)
      // the first of two boxes: the whole ones only
      expect(st.expected, what).toBe(Math.floor(goal / (unit * 1000)));
    else expect(milli(st.expected.toFixed(3).replace('.', ',')) * unit, what).toBe(goal);
  }
}

describe('sums with units', () => {
  it('come out right in the smallest unit, step by step, and so do the small sums of the hints', () => {
    for (const { at, ex } of everyExercise(MEASURE_SKILLS)) {
      for (const st of ex.steps) {
        checkStep(st, at);
        for (const sm of st.hint.steps)
          expect(Math.abs(work(sm.tokens) - sm.expected), `${at} hint ${sm.tokens.join(' ')}`).toBeLessThan(
            1e-6,
          );
      }
    }
  });

  it('end in the same answer with the picture as without it', () => {
    const same: [string, number[]][] = [
      ['meas.length', [1, 2, 3, 4]],
      ['meas.weight', [1, 2, 3]],
      ['meas.volume', [1, 2, 3]],
      ['meas.time', [2, 3, 4, 5]],
      ['meas.box', [1, 2, 3]],
      ['meas.area', [3]],
    ];
    for (const [id, levels] of same)
      for (const level of levels)
        for (let seed = 0; seed < SEEDS; seed++) {
          const make = (support: 'see' | 'bare') => skill(id).make(level, support, createRng(seed));
          expect(last(make('see')).expected, `${id} ${level} #${seed}`).toBe(last(make('bare')).expected);
        }
  });

  it('fill cups from a jug', () => {
    let seen = 0;
    for (const { at, level, ex } of all('meas.volume')) {
      if (level !== 2 || ex.story?.key !== 'sk.meas.story.cups') continue;
      seen++;
      const { v, cup, u } = ex.story.params as { v: string; cup: number; u: string };
      expect(last(ex).expected * cup * UNIT[u]! * 1000, at).toBe(milli(v) * 1000);
    }
    expect(seen).toBeGreaterThan(20);
  });

  it('stay within the numbers of their level', () => {
    const units = (ex: Exercise) =>
      new Set(ex.steps.flatMap((s) => s.tokens).filter((t) => UNIT[t] !== undefined));
    const allowed: Record<string, string[][]> = {
      'meas.length': [
        ['km', 'm', 'cm'],
        ['km', 'hm', 'm', 'dm', 'cm', 'mm'],
      ],
      'meas.weight': [
        ['kg', 'g'],
        ['kg', 'g'],
        ['ton', 'kg', 'g', 'mg'],
      ],
      'meas.volume': [
        ['l', 'dl', 'cl', 'ml'],
        ['l', 'dl', 'cl', 'ml'],
        ['m³', 'dm³', 'cm³', 'l', 'ml'],
      ],
    };
    for (const id of Object.keys(allowed)) {
      const commas = new Map<number, number>();
      for (const { at, level, ex } of all(id)) {
        const set = allowed[id]?.[level - 1];
        if (set) for (const u of units(ex)) expect(set, `${at} ${u}`).toContain(u);
        const comma =
          ex.steps.some((s) => s.places > 0) || ex.steps.some((s) => s.tokens.some((t) => /\d,\d/.test(t)));
        if (comma) commas.set(level, (commas.get(level) ?? 0) + 1);
        for (const s of ex.steps) expect(s.expected, at).toBeLessThanOrEqual(100_000);
      }
      // whole numbers first; the comma is what the later levels are about
      expect(commas.get(1) ?? 0, id).toBe(0);
      expect(commas.get(id === 'meas.length' ? 3 : 2) ?? 0, id).toBeGreaterThan(SEEDS);
      if (id === 'meas.length') expect(commas.get(2) ?? 0).toBe(0);
    }
  });

  it('name the trap of 1 m 5 cm', () => {
    let seen = 0;
    for (const { at, level, ex } of all('meas.length')) {
      const { n, r } = (ex.story?.params ?? {}) as { n?: number; r?: number };
      if (level !== 3 || n === undefined || r === undefined || r >= 10 || last(ex).places !== 2) continue;
      seen++;
      expect(
        last(ex).slips.map((s) => s.typed),
        at,
      ).toContain(Number(`${n}.${r}`));
    }
    expect(seen).toBeGreaterThan(5);
  });
});

describe('the staircase', () => {
  it('has the sum on its own steps, and the arrow says what those steps are together', () => {
    let seen = 0;
    for (const { at, ex } of everyExercise(MEASURE_SKILLS)) {
      if (ex.model?.type !== 'stairs') continue;
      seen++;
      const m: StairsModel = ex.model;
      expect(m.also, at).toHaveLength(m.units.length);
      for (const u of m.units) if (u.startsWith('w:')) expect(measureNl, at).toHaveProperty([u.slice(2)]);
      // each step of the picture really is × factor
      for (let i = 1; i < m.units.length; i++)
        expect(UNIT[m.units[i - 1]!]! / UNIT[m.units[i]!]!, `${at} ${m.units.join()}`).toBe(m.factor);
      m.also.forEach((u, i) => {
        if (u) expect(UNIT[u], at).toBe(UNIT[m.units[i]!]);
      });
      const [given, asked] = m.values;
      expect(given?.slot, at).toBeNull();
      if (m.arrow) {
        const { from, to, by } = m.arrow;
        expect([given?.at, asked?.at], at).toEqual([from, to]);
        expect(by, at).toBe(m.factor ** Math.abs(from - to));
        expect(asked, at).toMatchObject({ n: null, slot: 'to' });
      } else expect(m.values, at).toHaveLength(1);
      expect(new Set(m.values.map((v) => v.at)).size, at).toBe(m.values.length);
      const factor = ex.steps.find((s) => s.slot === 'by');
      expect(factor?.expected ?? null, at).toBe(m.arrow?.slot ? m.arrow.by : null);
    }
    expect(seen).toBeGreaterThan(500);
  });

  it('knows the slip of × 10 on the stairs of areas', () => {
    for (const { at, level, support, ex } of all('meas.area')) {
      if (level !== 3 || support !== 'bare') continue;
      expect(last(ex).slips.length, at).toBeGreaterThanOrEqual(2);
      const keys = last(ex).slips.map((s) => s.say.key);
      expect(keys, `${at} ${last(ex).tokens.join(' ')}`).toContain('sk.meas.conv.slip.area');
    }
  });
});

describe('time', () => {
  const minutes = (t: unknown) => {
    const [h, m] = String(t).split(':').map(Number);
    return h! * 60 + m!;
  };
  const DAY = 24 * 60;
  /** What was typed for the hours and the minutes in the end (0 when not asked). */
  const typed = (ex: Exercise): [number, number] => {
    const by = (slot: string) => ex.steps.find((s) => s.slot === slot)?.expected;
    if (ex.model) return [by('h') ?? 0, by('m') ?? 0];
    const first = ex.steps[0]!;
    if (ex.steps.length === 2) return [first.expected, last(ex).expected];
    return first.tokens.at(-1) === 'w:word.min' ? [0, first.expected] : [first.expected, 0];
  };

  it('reads the clock from its hands and from the words', () => {
    const kinds = new Set<string>();
    for (const { at, level, ex } of all('meas.time')) {
      if (level !== 1) continue;
      const { key, params = {} } = ex.story!;
      const m = ex.model as ClockModel;
      const part = String(params.part).split('.').at(-1);
      let real: number;
      if (key === 'sk.meas.time.hands') {
        const face = m.faces[0]!;
        expect(face.mode, at).toBe('hands');
        real = (face.h % 12) * 60 + face.m;
      } else {
        const h = (Number(params.h) % 12) * 60;
        const n = Number(params.n);
        const kind = key.split('.').at(-1)!;
        const off: Record<string, number> = {
          past: n,
          quarterpast: 15,
          beforehalf: -30 - n,
          half: -30,
          pasthalf: -30 + n,
          quarterto: -15,
          to: -n,
        };
        // never more than 14 minutes from the hour or the half hour
        if (!kind.startsWith('quarter') && kind !== 'half') {
          expect(n, at).toBeGreaterThanOrEqual(1);
          expect(n, at).toBeLessThanOrEqual(14);
        }
        real = (h + off[kind]! + 12 * 60) % (12 * 60);
        kinds.add(kind);
      }
      if (part !== 'morning') real += 12 * 60;
      const [h, min] = ex.steps.map((s) => s.expected) as [number, number];
      expect(h * 60 + min, `${at} ${key}`).toBe(real);
      const range = { morning: [0, 12], afternoon: [12, 18], evening: [18, 24] }[part!]!;
      expect(h >= range[0]! && h < range[1]!, at).toBe(true);
      expect(m.faces.at(-1), at).toMatchObject({ h, m: min, mode: 'digits', slots: { h: 'h', m: 'm' } });
    }
    expect(kinds.size).toBe(7);
  });

  it('counts how long, what time it ends and what time it began', () => {
    const seen = new Map<string, number>();
    for (const { at, level, ex } of all('meas.time')) {
      if (level !== 2 && level !== 4) continue;
      const { key, params: p = {} } = ex.story!;
      seen.set(key, (seen.get(key) ?? 0) + 1);
      const [h, m] = typed(ex);
      if (key.endsWith('.bus')) {
        const now = minutes(p.b) % 60;
        let bus = minutes(p.a) % 60;
        while (bus <= now) bus += Number(p.n);
        expect(bus, at).toBeLessThan(60);
        expect(last(ex).expected, at).toBe(bus - now);
        continue;
      }
      expect(m, at).toBeLessThan(60);
      if (key.endsWith('.end')) expect(h * 60 + m, at).toBe(minutes(p.a) + Number(p.h) * 60 + Number(p.m));
      else if (key.endsWith('.begin'))
        expect(h * 60 + m, at).toBe(minutes(p.b) - Number(p.h) * 60 - Number(p.m));
      else {
        const night = level === 4;
        expect(minutes(p.b) < minutes(p.a), at).toBe(night);
        expect(h * 60 + m, `${at} ${p.a} ${p.b}`).toBe(minutes(p.b) - minutes(p.a) + (night ? DAY : 0));
        // an hour at most is counted three or four times on the same day
        if (!night) expect(h, at).toBeLessThanOrEqual(3);
      }
      if (level === 2) expect(m % 5, at).toBe(0);
    }
    expect(
      [...seen.values()].every((n) => n >= 10),
      JSON.stringify([...seen]),
    ).toBe(true);
    expect(seen.size).toBe(7);
  });

  it('goes to another time zone and back', () => {
    let past = 0;
    for (const { at, level, ex } of all('meas.time')) {
      if (level !== 5) continue;
      const { key, params: p = {} } = ex.story!;
      const by = Number(p.n) * 60 * (key.endsWith('later') ? 1 : -1);
      const raw = minutes(p.a) + by;
      if (raw < 0 || raw >= DAY) past++;
      const [h, m] = typed(ex);
      expect(h * 60 + m, at).toBe((raw + DAY) % DAY);
    }
    expect(past).toBeGreaterThan(SEEDS / 2);
  });

  it('shows clocks that agree with the sum', () => {
    for (const { at, level, support, ex } of all('meas.time')) {
      if (level === 1 || support === 'bare' || ex.model?.type !== 'clock') continue;
      const m = ex.model;
      for (const part of [...m.faces, m.between])
        for (const k of ['h', 'm'] as const) {
          const slot = part?.slots[k];
          if (slot) expect(ex.steps.find((s) => s.slot === slot)?.expected, at).toBe(part[k]);
        }
      if (m.between) {
        const [a, b] = m.faces as [ClockModel['faces'][number], ClockModel['faces'][number]];
        const gap = (b.h * 60 + b.m - a.h * 60 - a.m + DAY) % DAY;
        expect(m.between.h * 60 + m.between.m, at).toBe(gap);
      }
    }
  });
});

describe('perimeter and area', () => {
  const len = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const round = (pts: [number, number][]) =>
    pts.reduce((sum, p, i) => sum + len(p, pts[(i + 1) % pts.length]!), 0);
  const inside = (pts: [number, number][]) =>
    Math.abs(
      pts.reduce((sum, [x, y], i) => {
        const [u, v] = pts[(i + 1) % pts.length]!;
        return sum + x * v - u * y;
      }, 0),
    ) / 2;

  it('are those of the figure on the paper', () => {
    for (const { at, level, ex } of all('meas.area')) {
      if (ex.model?.type !== 'grid') continue;
      const g: GridModel = ex.model;
      const shape = g.shapes.at(-1)!;
      const size = level === 1 ? round(shape.pts) * g.per : inside(shape.pts) * g.per ** 2;
      const ha = last(ex).tokens.at(-1) === 'ha';
      expect(last(ex).expected * (ha ? 10_000 : 1), at).toBeCloseTo(size, 6);
      expect(last(ex).tokens.at(-1), at).toBe(level === 1 ? g.unit : ha ? 'ha' : `${g.unit}²`);
      // a free square all round, and room for the figure on an iPad
      for (const [x, y] of g.shapes.flatMap((s) => s.pts))
        expect(x >= 1 && y >= 1 && x <= g.cols - 1 && y <= g.rows - 1, at).toBe(true);
      expect(g.cols, at).toBeLessThanOrEqual(16);
      expect(g.rows, at).toBeLessThanOrEqual(15);
      for (const l of g.lengths) {
        const n = len(l.a, l.b) * g.per;
        if (l.slot) expect(ex.steps.find((s) => s.slot === l.slot)?.expected, at).toBe(n);
        else expect(l.text, at).toBe(`${n} ${g.unit}`);
      }
      // the parts of a figure are the parts it is cut in
      if (g.cuts.length) {
        const parts = ex.steps.filter((s) => s.slot?.startsWith('a')).map((s) => s.expected);
        expect(parts, at).toHaveLength(2);
        expect(parts[0]! + parts[1]!, at).toBeCloseTo(size, 6);
      }
    }
  });

  it('are right without the figure', () => {
    for (const { at, level, support, ex } of all('meas.area')) {
      if (support !== 'bare' || level === 3 || !ex.story) continue;
      const { key, params: p = {} } = ex.story;
      const n = (k: string) => Number(p[k]);
      const answer = last(ex).expected;
      if (key === 'sk.meas.per.square') expect(answer, at).toBe(n('a') + n('a') + n('a') + n('a'));
      else if (key === 'sk.meas.tri.story') {
        expect(answer * 2, at).toBe(n('l') * n('b'));
        expect(Math.max(n('l'), n('b')), at).toBeLessThanOrEqual(20);
      } else if (key === 'sk.meas.parts.ell') expect(answer, at).toBe(n('w1') * n('h1') + n('w2') * n('h2'));
      else if (key === 'sk.meas.parts.roof')
        expect(answer * 2, at).toBe(2 * n('w1') * n('h1') + n('w2') * n('h2'));
      else if (key === 'sk.meas.area.rect') {
        const size = level === 1 ? n('l') + n('b') + n('l') + n('b') : n('l') * n('b');
        expect(answer * (level === 5 ? 10_000 : 1), at).toBe(size);
        expect(n('b'), at).toBeLessThanOrEqual(n('l'));
        if (level < 5) expect(n('l'), at).toBeLessThanOrEqual(20);
      }
    }
  });

  it('names the other one of the two when it is given instead', () => {
    for (const { at, level, support, ex } of all('meas.area')) {
      if (level > 2 || support !== 'bare' || ex.story?.key !== 'sk.meas.area.rect') continue;
      const { l, b } = ex.story.params as { l: number; b: number };
      const other = level === 1 ? l * b : 2 * (l + b);
      if (other === last(ex).expected) continue;
      expect(
        last(ex).slips.map((s) => s.typed),
        at,
      ).toContain(other);
    }
  });
});

describe('the volume of a box', () => {
  it('is that of its edges, in cubes or in litres', () => {
    for (const { at, level, ex } of all('meas.box')) {
      const p = ex.story?.params ?? {};
      const m = ex.model?.type === 'blocks' ? ex.model : null;
      const [l, b, h] = m ? [m.w, m.d, m.h] : [plain(p.l), plain(p.b), plain(p.h)];
      const unit = m ? m.unit : String(p.u ?? 'dm');
      // in tenths, so that a half stays whole
      const size = (l * 10 * (b * 10) * (h * 10)) / 1000;
      const litres = { m: 1000, dm: 1, cm: 1 / 1000 }[unit]!;
      const answer = level === 3 ? size * litres : size;
      expect(last(ex).expected, at).toBeCloseTo(answer, 6);
      expect(last(ex).places, at).toBe(0);
      if (level === 1) expect(Math.max(l, b, h), at).toBeLessThanOrEqual(6);
      if (level === 2) expect(Math.max(l, b, h), at).toBeLessThanOrEqual(10);
      if (!m) continue;
      if (m.cubes === 'layer') expect([l, b, h].every(Number.isInteger), at).toBe(true);
      const layer = ex.steps.find((s) => s.slot === 'layer');
      if (layer) expect(layer.expected, at).toBeCloseTo(l * b, 6);
      const total = ex.steps.find((s) => s.slot === 'total');
      expect(total?.expected, at).toBeCloseTo(size, 6);
    }
  });
});
