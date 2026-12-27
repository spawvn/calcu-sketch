import { describe, expect, it } from 'vitest';
import { cow, creature, flag, hero } from '../../src/draw/doodles';
import type { Mark } from '../../src/draw/model';
import { footOf, headOf } from '../../src/draw/places';

const stroke = (pts: [number, number][]): Mark => {
  const like = hero().marks.find((m) => m.k === 's') as Extract<Mark, { k: 's' }>;
  return { ...like, tool: 'pen', w: 12, p: pts.flatMap(([x, y]) => [x, y, 0.5]) };
};
const ring = (cx: number, cy: number, r: number): [number, number][] =>
  Array.from({ length: 40 }, (_, i) => [
    cx + Math.cos((i / 39) * Math.PI * 2) * r,
    cy + Math.sin((i / 39) * Math.PI * 2) * r,
  ]);

describe('the head a crown fits', () => {
  it('is over the eyes, also when an arm reaches higher', () => {
    const marks: Mark[] = [
      stroke(ring(500, 300, 90)),
      stroke([
        [500, 390],
        [500, 850],
      ]),
      stroke([
        [500, 450],
        [330, 120],
      ]),
      { k: 'e', x: 470, y: 290, r: 18 },
      { k: 'e', x: 530, y: 290, r: 18 },
    ];
    const h = headOf({ marks });
    expect(h?.x).toBe(500);
    expect(h?.y).toBeCloseTo(210, -1);
    expect(h?.w).toBeGreaterThan(140);
    expect(h?.w).toBeLessThan(260);
  });

  it('is above the eyes of everybody the game can draw', () => {
    for (const d of [hero(), cow(), ...[1, 2, 3, 4, 5].map((n) => creature(n))]) {
      const eyes = d.marks.flatMap((m) => (m.k === 'e' ? [m] : []));
      const h = headOf(d);
      expect(h).not.toBeNull();
      expect(h?.y).toBeLessThan(Math.min(...eyes.map((e) => e.y)));
      expect(h?.x).toBeGreaterThanOrEqual(Math.min(...eyes.map((e) => e.x)));
      expect(h?.x).toBeLessThanOrEqual(Math.max(...eyes.map((e) => e.x)));
    }
  });

  it('is never too small to see, also on a single flat line, and there is none on an empty page', () => {
    const marks = [
      stroke([
        [100, 500],
        [900, 500],
      ]),
    ];
    expect(headOf({ marks })?.w).toBeGreaterThan(120);
    expect(headOf({ marks: [] })).toBeNull();
  });
});

describe('the foot a drawing stands on', () => {
  it('of a flag is its pole, not the middle of the cloth', () => {
    expect(footOf(flag())).toBeLessThan(-80);
  });
  it('of a drawing without lines is its middle', () => {
    expect(footOf({ marks: [] })).toBe(0);
  });
});
