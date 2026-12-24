/** Small builders the skill definitions share: a step, a bar, a line for Stip. */
import type { SmallStep } from '../hints';
import { placesOf } from './num';
import type { ExStep, Say, Slip, StripBar, StripLook, StripModel, StripNote, TreeModel } from './types';

export const say = (key: string, params?: Record<string, string | number>): Say =>
  params ? { key, params } : { key };

/** A word that is itself a line of src/i18n, as a parameter of another line: `{thing}` becomes "reep". */
export const ref = (key: string): string => `@${key}`;

export interface StepOptions {
  /** Digits the box takes behind the comma; left out, as many as the answer has. */
  places?: number;
  ask?: Say | null;
  hint?: Say | null;
  small?: SmallStep[];
  slips?: Slip[];
  slot?: string | null;
}

export function step(tokens: string[], expected: number, o: StepOptions = {}): ExStep {
  // a slip is never the right answer, and each wrong number is named once
  const seen = new Set<number>([expected]);
  const slips = (o.slips ?? []).filter((s) => {
    if (seen.has(s.typed) || !Number.isFinite(s.typed) || s.typed < 0) return false;
    seen.add(s.typed);
    return true;
  });
  return {
    tokens,
    expected,
    places: o.places ?? placesOf(expected),
    ask: o.ask ?? null,
    hint: { say: o.hint ?? null, steps: o.small ?? [] },
    slips,
    slot: o.slot ?? null,
  };
}

export const slip = (typed: number, key: string, params?: Record<string, string | number>): Slip => ({
  typed,
  say: say(key, params),
});

export const bar = (parts: number, marked: number, o: Partial<StripBar> = {}): StripBar => ({
  parts,
  marked,
  more: 0,
  cuts: true,
  label: 'none',
  labelSlot: null,
  ...o,
});

/** A strip: bars under each other, and the numbers written over and under the first one. */
export const strip = (look: StripLook, bars: StripBar[], notes: StripNote[] = []): StripModel => ({
  type: 'strip',
  look,
  bars,
  notes,
});

/**
 * A number over (or under) a run of parts of a strip's first bar. `value` is a number that is given, or the
 * name of the slot the player fills.
 */
export const note = (
  from: number,
  to: number,
  value: number | string,
  o: { side?: 'over' | 'under'; places?: number; unit?: string } = {},
): StripNote => ({
  side: o.side ?? 'over',
  from,
  to,
  n: typeof value === 'number' ? value : null,
  slot: typeof value === 'string' ? value : null,
  places: o.places ?? (typeof value === 'number' ? placesOf(value) : 0),
  unit: o.unit ?? '',
});

/** A part of a sum that becomes one number: the tokens it stands for, and the slot of that number. */
export interface TreePart {
  from: number;
  to: number;
  slot: string;
  places?: number;
  unit?: string;
}

/**
 * A sum worked out line by line. `parts` are the parts that become one number, in the order they are worked
 * out. A part that holds other parts stands a line lower than they do; parts that do not touch share a line.
 * What a line has not taken up yet is written again on it, token by token.
 */
export function tree(tokens: string[], parts: readonly TreePart[]): TreeModel {
  const row = parts.map(() => 1);
  parts.forEach((p, i) => {
    for (let j = 0; j < i; j++) {
      const q = parts[j] as TreePart;
      if (q.from >= p.from && q.to <= p.to) row[i] = Math.max(row[i] as number, (row[j] as number) + 1);
    }
  });
  const lines: TreeModel['lines'] = [];
  for (let r = 1; r <= Math.max(0, ...row); r++) {
    const line: TreeModel['lines'][number] = [];
    let at = 0;
    while (at < tokens.length) {
      // the largest part that begins here and is worked out by now
      let best: TreePart | null = null;
      parts.forEach((p, i) => {
        if (p.from === at && (row[i] as number) <= r && (!best || p.to > best.to)) best = p;
      });
      const part = best as TreePart | null;
      if (part) {
        line.push({
          from: part.from,
          to: part.to,
          slot: part.slot,
          places: part.places ?? 0,
          unit: part.unit ?? '',
        });
        at = part.to + 1;
      } else {
        line.push({ from: at, to: at, slot: null, places: 0, unit: '' });
        at++;
      }
    }
    lines.push(line);
  }
  return { type: 'tree', tokens, lines };
}
