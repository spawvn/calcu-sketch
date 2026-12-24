/** Graphs and the average, checked from the graph's own values and from the words of the question. */
import { describe, expect, it, vi } from 'vitest';
import { DATA_SKILLS } from '../../src/core/skills/defs/data';
import type { ChartModel, Exercise, ExStep, Say } from '../../src/core/skills/types';
import { dataEn, dataNl } from '../../src/i18n/skills/data';
import { describeSkills, everyExercise, SEEDS } from '../sim/skillcheck';

vi.setConfig({ testTimeout: 60_000 });

describeSkills('data', DATA_SKILLS, { nl: dataNl, en: dataEn });

const all = (id: string) =>
  everyExercise(
    DATA_SKILLS.filter((s) => s.id === id),
    SEEDS,
  );
const last = (ex: Exercise): ExStep => ex.steps[ex.steps.length - 1]!;
const chartOf = (ex: Exercise): ChartModel => {
  if (ex.model?.type !== 'chart') throw new Error('no chart');
  return ex.model;
};
const add = (list: number[]) => list.reduce((a, b) => a + b, 0);

/** The value that goes with a label named in a question. */
function valueAt(m: ChartModel, name: unknown): number {
  const i = m.labels.findIndex((l) => `@${l.key}` === name || l.params?.t === name);
  if (i < 0) throw new Error(`no label ${name}`);
  return m.values[i]!;
}

/** The answer to a question, from the graph alone. */
function answerTo(ask: Say, ex: Exercise): number {
  const m = chartOf(ex);
  const p = ask.params ?? {};
  const { key } = ask;
  if (key === 'sk.data.pie.missing') return 100 - add(m.values) + valueAt(m, p.name);
  if (key === 'sk.data.read' && m.kind === 'pie')
    return (Number(ex.story?.params?.n) * valueAt(m, p.name)) / 100;
  if (key === 'sk.data.read.ride') return valueAt(m, p.t);
  if (key.startsWith('sk.data.read')) return valueAt(m, p.name);
  if (key.startsWith('sk.data.more')) return valueAt(m, p.a) - valueAt(m, p.b);
  if (key === 'sk.data.between') return valueAt(m, p.b) - valueAt(m, p.a);
  if (key === 'sk.data.total') return add(m.values);
  if (key.startsWith('sk.data.range')) return Math.max(...m.values) - Math.min(...m.values);
  if (key === 'sk.data.stop') {
    const time = (l: Say) => {
      const [h, min] = String(l.params?.t).split(':').map(Number);
      return h! * 60 + min!;
    };
    const flat = m.values.flatMap((v, i) => (i > 0 && v === m.values[i - 1] ? [i] : []));
    return time(m.labels[flat.at(-1)!]!) - time(m.labels[flat[0]! - 1]!);
  }
  throw new Error(key);
}

describe('reading graphs', () => {
  it('answers every question from the graph itself', () => {
    const asked = new Set<string>();
    for (const { at, ex } of all('data.read'))
      for (const st of ex.steps) {
        asked.add(st.ask!.key);
        expect(st.expected, `${at} ${st.ask?.key}`).toBe(answerTo(st.ask!, ex));
        if (st.slot) {
          const m = chartOf(ex);
          expect(m.values[m.slots.indexOf(st.slot)], at).toBe(st.expected);
        }
      }
    expect(asked.size).toBeGreaterThanOrEqual(16);
  });

  it('puts every value on a line or halfway, so that it can be read exactly', () => {
    for (const { at, ex } of all('data.read')) {
      const m = chartOf(ex);
      expect(m.labels, at).toHaveLength(m.values.length);
      expect(m.slots, at).toHaveLength(m.values.length);
      expect(new Set(m.labels.map((l) => JSON.stringify(l))).size, at).toBe(m.values.length);
      if (m.kind === 'pie') expect(add(m.values), at).toBe(100);
      if (m.kind === 'pie' || m.kind === 'table') {
        expect(m.written, at).toBe(true);
        continue;
      }
      expect(m.written, at).toBe(false);
      for (const v of m.values) {
        expect(Number.isInteger((v * 2) / m.step), `${at} ${v} on steps of ${m.step}`).toBe(true);
        expect(v, at).toBeLessThanOrEqual(m.max);
      }
      expect(m.max % m.step, at).toBe(0);
      expect(m.max / m.step, at).toBeLessThanOrEqual(10);
    }
  });

  it('has the kind of graph of its level', () => {
    const kinds: Record<number, string[]> = {
      1: ['bar', 'table'],
      2: ['bar', 'table'],
      3: ['picture'],
      4: ['line'],
      5: ['pie'],
    };
    for (const { at, level, ex } of all('data.read')) {
      const m = chartOf(ex);
      expect(kinds[level], at).toContain(m.kind);
      expect(m.picture !== null, at).toBe(level === 3);
      if (m.picture) {
        // half a picture is always there, and its count is a slip that is known
        expect(
          m.values.some((v) => v % m.picture!.per !== 0),
          at,
        ).toBe(true);
        expect(ex.steps[0]!.slips.length, at).toBeGreaterThan(2);
      }
    }
  });

  it('leaves every number of a table written: a cell with a slot would hide what is asked', () => {
    let tables = 0;
    for (const { at, ex } of all('data.read')) {
      const m = chartOf(ex);
      if (m.kind !== 'table') continue;
      tables++;
      expect(
        m.slots.every((s) => s === null),
        at,
      ).toBe(true);
      for (const st of ex.steps) expect(st.slot, at).toBeNull();
    }
    expect(tables).toBeGreaterThan(0);
  });

  it('speaks of halfway only where a bar can end there', () => {
    const lines = new Set<string>();
    for (const { at, level, ex } of all('data.read')) {
      const m = chartOf(ex);
      if (level !== 1 || m.kind !== 'bar') continue;
      for (const st of ex.steps) {
        const says = [st.hint.say!.key, ...st.slips.map((s) => s.say.key)];
        const halfway = says.some((k) => /halfway/i.test(dataEn[k as keyof typeof dataEn]));
        expect(halfway, at).toBe(m.step % 2 === 0);
        for (const s of st.slips) expect(Number.isInteger(s.typed), at).toBe(true);
        for (const k of says) lines.add(k);
      }
    }
    expect(lines).toContain('sk.data.slip.whole');
  });

  it('names a left-out half picture, also when there is no whole one', () => {
    for (const { at, level, ex } of all('data.read')) {
      if (level !== 3) continue;
      const { per } = chartOf(ex).picture!;
      const st = ex.steps[0]!;
      const zero = st.slips.find((s) => s.typed === 0);
      expect(zero?.say.key, at).toBe(st.expected < per ? 'sk.data.picture.slip.nohalf' : undefined);
    }
  });

  it('asks two different sums of a circle, and says what is true of its 10%', () => {
    const lines = new Set<string>();
    for (const { at, level, ex } of all('data.read')) {
      if (level !== 5) continue;
      const [one, two] = ex.steps as [ExStep, ExStep];
      if (one.ask!.key === two.ask!.key) expect(one.expected, at).not.toBe(two.expected);
      for (const st of ex.steps)
        for (const s of st.slips) {
          const { key } = s.say;
          if (!key.startsWith('sk.data.pie.slip.ten')) continue;
          lines.add(key);
          const times = st.expected / s.typed;
          if (key === 'sk.data.pie.slip.ten') expect(Number.isInteger(times), at).toBe(true);
          else if (key === 'sk.data.pie.slip.ten.half') expect(times, at).toBe(0.5);
          else expect(times > 1 && Number.isInteger(times * 2) && !Number.isInteger(times), at).toBe(true);
        }
    }
    expect(lines.size).toBe(3);
  });

  it('has its titles and axes in both languages', () => {
    for (const { at, ex } of everyExercise(DATA_SKILLS, SEEDS)) {
      if (ex.model?.type !== 'chart') continue;
      for (const s of [ex.model.title, ex.model.axis])
        for (const table of [dataEn, dataNl]) expect(table, at).toHaveProperty([s!.key]);
      // the painter writes the unit behind the axis itself
      if (ex.model.unit)
        for (const table of [dataEn, dataNl])
          expect(table[ex.model.axis!.key as keyof typeof dataEn], at).not.toContain(ex.model.unit);
    }
  });
});

describe('the average', () => {
  const given = (ex: Exercise) => String(ex.story?.params?.list).split(', ').map(Number);

  it('is the total shared over how many there are', () => {
    for (const { at, level, support, ex } of all('data.mean')) {
      if (level === 3) continue;
      const list = support === 'see' ? chartOf(ex).values : given(ex);
      expect(Math.round(last(ex).expected * list.length * 10), at).toBe(add(list) * 10);
      expect(new Set(list).size, at).toBeGreaterThan(1);
      expect(Math.min(...list), at).toBeGreaterThan(0);
      if (level === 1) expect(list, at).toHaveLength(3);
      else expect(list.length >= 4 && list.length <= 6, at).toBe(true);
      // the total is a slip with a name when there is one box
      if (support === 'bare')
        expect(
          last(ex).slips.map((s) => s.typed),
          at,
        ).toContain(add(list));
      if (support === 'see') expect(ex.steps[0]!.expected, at).toBe(add(list));
    }
  });

  it('gives the missing number back', () => {
    for (const { at, level, support, ex } of all('data.mean')) {
      if (level !== 3) continue;
      const p = ex.story?.params ?? {};
      const m = support === 'see' ? chartOf(ex) : null;
      const known = m ? m.values.filter((_, i) => !m.hidden.includes(i)) : given(ex);
      expect(known, at).toHaveLength(Number(p.n) - 1);
      expect(last(ex).expected, at).toBe(Number(p.n) * Number(p.m) - add(known));
      expect(last(ex).expected, at).toBeGreaterThan(0);
      // copying the average from the story is a mistake with a name, never the answer
      expect(last(ex).expected, at).not.toBe(Number(p.m));
      expect(
        last(ex).slips.map((s) => s.say.key),
        at,
      ).toContain('sk.data.missing.slip.mean');
      if (!m) continue;
      expect(m.hidden, at).toHaveLength(1);
      expect(m.slots[m.hidden[0]!], at).toBe(last(ex).slot);
      expect(m.mean, at).toEqual({ n: Number(p.m), slot: null, places: 0 });
    }
  });

  it('fits on its axis', () => {
    for (const { at, ex } of all('data.mean')) {
      if (ex.model?.type !== 'chart') continue;
      expect(Math.max(...ex.model.values), at).toBeLessThanOrEqual(ex.model.max);
      expect(ex.model.max % ex.model.step, at).toBe(0);
    }
  });
});
