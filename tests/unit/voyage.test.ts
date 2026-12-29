import { describe, expect, it } from 'vitest';
import type { Mark } from '../../src/draw/model';
import { seatIn } from '../../src/mechanics/share';
import { freeSide } from '../../src/scenes/voyage';

const line = (...pts: [number, number][]): Mark => ({
  k: 's',
  tool: 'pen',
  c: 0,
  w: 10,
  p: pts.flatMap(([x, y]) => [x, y, 0.5]),
});
const hull = line([0, 300], [100, 400], [300, 400], [400, 300], [0, 300]);
const mast = line([200, 300], [200, 0]);
const box = { x: 0, y: 0, w: 400, h: 400 };
const side = (...marks: Mark[]) => freeSide(marks, box, seatIn(marks, box));

describe('where the captain stands in a boat', () => {
  it('stands on the side of the mast that has no sail', () => {
    expect(side(hull, mast, line([200, 10], [340, 250], [200, 250]))).toBe(-1);
    expect(side(hull, mast, line([200, 10], [60, 250], [200, 250]))).toBe(1);
  });

  it('stands in the middle of a boat without a sail, or with one on both sides', () => {
    expect(side(hull, mast)).toBe(0);
    expect(side(hull, mast, line([200, 10], [340, 250], [60, 250], [200, 10]))).toBe(0);
    expect(side()).toBe(0);
  });
});
