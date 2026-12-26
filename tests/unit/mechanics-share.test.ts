import { describe, expect, it } from 'vitest';
import { standIn } from '../../src/draw/doodles';
import { bounds, type Mark, visibleMarks } from '../../src/draw/model';
import { seatIn } from '../../src/mechanics/share';
import { FISH_ONE_BY_ONE, Food } from '../../src/scenes/art/food';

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
