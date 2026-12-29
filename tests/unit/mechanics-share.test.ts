import { describe, expect, it } from 'vitest';
import { PAGES } from '../../src/content/curriculum';
import { standIn } from '../../src/draw/doodles';
import { FrameCache } from '../../src/draw/living';
import { bounds, type Mark, visibleMarks } from '../../src/draw/model';
import { en } from '../../src/i18n/en';
import { nl } from '../../src/i18n/nl';
import { ShareView, seatIn } from '../../src/mechanics/share';
import { FISH_ONE_BY_ONE, Food, isGoods } from '../../src/scenes/art/food';
import { goodsOf } from '../../src/scenes/art/goods';

const stroke = (...pts: [number, number][]): Mark => ({
  k: 's',
  tool: 'pen',
  c: 0,
  w: 10,
  p: pts.flatMap(([x, y]) => [x, y, 0.5]),
});
const seatOf = (marks: Mark[]) => {
  const box = bounds({ marks });
  if (!box) throw new Error('an empty drawing');
  return { ...seatIn(marks, box), box };
};

describe('where the fish sit in a boat', () => {
  it('is on the rim of the hull of the built-in boat, not on its sail', () => {
    const { rim, mid, wide, box } = seatOf(visibleMarks(standIn('c2.boat', 'prop')));
    // the hull is drawn from 560 down to 690
    expect(Math.abs(box.y + rim * box.h - 560)).toBeLessThan(30);
    expect(mid).toBeCloseTo(0.5, 1);
    expect(wide).toBeGreaterThan(0.9);
  });

  it('follows a hull that is not in the middle of the drawing', () => {
    const hull = stroke([100, 500], [500, 500], [450, 600], [150, 600], [100, 500]);
    const { mid, box } = seatOf([hull, stroke([300, 500], [300, 100], [900, 300], [300, 300])]);
    expect(Math.abs(box.x + mid * box.w - 300)).toBeLessThan(15);
  });

  it('stays inside any drawing: a circle, a line, a tall box, a single dot', () => {
    const circle = Array.from({ length: 40 }, (_, i): [number, number] => [
      300 + 200 * Math.cos((i / 39) * Math.PI * 2),
      300 + 200 * Math.sin((i / 39) * Math.PI * 2),
    ]);
    for (const marks of [
      [stroke(...circle)],
      [stroke([100, 300], [800, 300])],
      [stroke([100, 100], [200, 100], [200, 900], [100, 900], [100, 100])],
      [stroke([400, 400])],
      [{ k: 'e', x: 100, y: 100, r: 30 } as Mark],
    ]) {
      const { rim, mid, wide } = seatOf(marks);
      expect(rim).toBeGreaterThanOrEqual(0.4);
      expect(rim).toBeLessThanOrEqual(0.8);
      expect(mid).toBeGreaterThan(0);
      expect(mid).toBeLessThan(1);
      expect(wide).toBeGreaterThan(0);
      expect(wide).toBeLessThanOrEqual(1.01);
    }
  });
});

describe('the bucket of fish', () => {
  /** How many fish are drawn: each one is turned about its own middle, and so is the bucket, once. */
  const fishIn = (count: number, k: number): number => {
    let turns = 0;
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (_, name) => (name === 'rotate' ? () => turns++ : name === 'globalAlpha' ? 1 : () => undefined),
      set: () => true,
    });
    const bucket = new Food('fish');
    bucket.count = count;
    bucket.rx = 56 + 96 * k;
    bucket.ry = 36 + 56 * k;
    bucket.draw(ctx as unknown as CanvasRenderingContext2D);
    return turns - 1;
  };

  it('holds exactly as many as are left, whatever size it has while it fills and empties', () => {
    for (let n = 1; n <= FISH_ONE_BY_ONE; n++)
      for (const k of [0, 0.3, 0.6, 1]) expect(fishIn(n, k), `${n} fish at ${k}`).toBe(n);
  });

  it('is a heap when there are more, at any size', () => {
    for (const k of [0, 0.5, 1]) expect(fishIn(42, k)).toBeGreaterThan(FISH_ONE_BY_ONE);
  });
});

describe('what is shared out in each place', () => {
  it('belongs to the place: fish swim in the Canals alone', () => {
    expect([2, 3, 4, 5, 6].map(goodsOf)).toEqual(['fish', 'cheeses', 'tulips', 'chocolates', 'rolls']);
    expect(['cake', 'chocolate', 'loaf', 'cheese'].some((k) => isGoods(k as Food['kind']))).toBe(false);
  });

  it('is what the lines speak of, in both languages', () => {
    for (const table of [nl, en] as Record<string, string>[])
      for (const goods of ['tulips', 'chocolates', 'rolls'])
        for (const line of [`prompt.sharing.${goods}`, `prompt.sharing.${goods}.see`]) {
          expect(table[line], line).toBeTruthy();
          expect(table[line], line).not.toMatch(/boot|boat|vis|fish/);
        }
  });

  it('goes up the mountain in cabins: no line of the mountains speaks of a boat', () => {
    for (const table of [nl, en] as Record<string, string>[]) {
      const lines = Object.keys(table).filter((k) => /^(page|studio)\.c3|cheeses|\.cabins/.test(k));
      expect(lines).toEqual(
        expect.arrayContaining([
          'prompt.sharing.cheeses',
          'prompt.sharing.cheeses.see',
          'prompt.td.cabins.see',
        ]),
      );
      for (const line of lines) expect(table[line], line).not.toMatch(/boot|boat/);
    }
  });

  it('is only ever dealt out after the Canals, never filled by the boat: there are no lines for that', () => {
    expect(PAGES.filter((p) => p.chapter > 2 && p.pictures.div === 'measuring')).toEqual([]);
  });
});

describe('the cable in the mountains', () => {
  const heights = (look: 'cable' | 'water', by: number): number[] => {
    const view = new ShareView(new FrameCache(), standIn('c3.cabin', 'prop'), {
      x: 70,
      y: 286,
      w: 860,
      h: 560,
    });
    view.setup({ whole: by * 30, by, meaning: 'sharing', support: 'see', unit: 10, look });
    return (view as unknown as { boats: { y: number }[] }).boats.map((b) => b.y);
  };

  it('goes up: every cabin hangs higher than the one on its left', () => {
    for (const by of [2, 4, 6, 7, 9, 12]) {
      const perRow = by <= 6 ? by : Math.ceil(by / 2);
      const ys = heights('cable', by);
      for (let i = 1; i < by; i++)
        if (i % perRow) expect(ys[i], `${by} cabins`).toBeLessThan(ys[i - 1] as number);
    }
  });

  it('is the only thing that does: boats lie level on the water', () => {
    expect(new Set(heights('water', 4)).size).toBe(1);
  });
});
