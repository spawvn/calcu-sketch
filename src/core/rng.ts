/**
 * A small seeded random generator (mulberry32).
 * Everything in src/core that needs chance takes one of these, so a seed replays exactly.
 */
export interface Rng {
  readonly seed: number;
  /** A float in [0, 1). */
  next(): number;
  /** An integer from min to max, both included. */
  int(min: number, max: number): number;
  /** A float from min (included) to max (excluded). */
  range(min: number, max: number): number;
  /** True with probability p. */
  chance(p: number): boolean;
  /** One item of a non-empty list. */
  pick<T>(items: readonly T[]): T;
  /** A new list in random order. */
  shuffle<T>(items: readonly T[]): T[];
  /** An independent generator, derived from this seed and a label. Does not advance this one. */
  fork(label: string | number): Rng;
  /** Where the generator stands, as plain data. restoreRng() carries on from exactly here. */
  snapshot(): RngSnapshot;
}

/** A generator's seed and position: two numbers that can be saved with the rest of a game's state. */
export interface RngSnapshot {
  seed: number;
  state: number;
}

/** A 32-bit hash of a string (FNV-1a). Used to turn names into seeds. */
export function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function createRng(seed: number | string): Rng {
  const start = (typeof seed === 'string' ? hashString(seed) : seed) >>> 0;
  return build(start, start);
}

/** The generator a snapshot was taken from, at the same position. */
export function restoreRng(snapshot: RngSnapshot): Rng {
  return build(snapshot.seed >>> 0, snapshot.state >>> 0);
}

function build(start: number, position: number): Rng {
  let state = position;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (min: number, max: number): number => min + Math.floor(next() * (max - min + 1));

  return {
    seed: start,
    next,
    int,
    range: (min, max) => min + next() * (max - min),
    chance: (p) => next() < p,
    pick: <T>(items: readonly T[]): T => {
      if (items.length === 0) throw new Error('pick() from an empty list');
      return items[int(0, items.length - 1)] as T;
    },
    shuffle: <T>(items: readonly T[]): T[] => {
      const out = items.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = int(0, i);
        const a = out[i] as T;
        out[i] = out[j] as T;
        out[j] = a;
      }
      return out;
    },
    fork: (label) => createRng(hashString(`${start}:${label}`)),
    snapshot: () => ({ seed: start, state }),
  };
}
