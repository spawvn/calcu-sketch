import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/core/rng';
import { creature } from '../../src/draw/doodles';
import { type Pt, Sketcher } from '../../src/engine/sketch';
import { holesIn } from '../../src/scenes/art/cheese';
import { CheeseTower, rowsOf } from '../../src/scenes/art/cheesetower';

describe('the holes of a cheese mountain', () => {
  it('lie whole inside it, clear of its edges and of one another', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const w = 260 + (seed % 6) * 100;
      const h = 120 + (seed % 5) * 23;
      const [l, t, r]: [Pt, Pt, Pt] = [
        [500 - w / 2, 236],
        [500 + w * 0.12, 236 - h],
        [500 + w / 2, 236],
      ];
      const holes = holesIn({ sk: new Sketcher(createRng(seed)) }, [l, t, r], w);
      expect(holes.length).toBeGreaterThanOrEqual(3);
      for (const o of holes)
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          const [x, y] = [o.x + Math.cos(a) * o.r, o.y + Math.sin(a) * o.r];
          // how high the mountain is above this point of the rim
          const side = x < t[0] ? (x - l[0]) / (t[0] - l[0]) : (r[0] - x) / (r[0] - t[0]);
          expect(y).toBeLessThan(236);
          expect(y).toBeGreaterThan(236 - h * side);
        }
      for (const [i, a] of holes.entries())
        for (const b of holes.slice(i + 1))
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r + b.r);
    }
  });
});

describe("the Big Cheese's tower", () => {
  it('has one cheese for every sum, and they go one at a time from the top', () => {
    for (let planned = 1; planned <= 24; planned++) {
      expect(rowsOf(planned).reduce((a, b) => a + b, 0)).toBe(planned);
      const tower = new CheeseTower(planned, 500, 252);
      for (let left = planned; left > 0; left--) {
        const now = tower.standing(left);
        const next = tower.next(left);
        expect(now).toHaveLength(left);
        expect(next.y).toBe(Math.min(...now.map((c) => c.y)));
        expect(tower.standing(left - 1).map((c) => c.n)).toEqual(
          now.filter((c) => c.n !== next.n).map((c) => c.n),
        );
        expect(tower.top(left - 1)).toBeGreaterThanOrEqual(tower.top(left));
      }
      expect(tower.top(0)).toBe(252);
    }
  });
});

describe('a creature drawn by "surprise me"', () => {
  it('stands on two feet, whatever its seed', () => {
    for (let seed = 0; seed < 200; seed++) {
      const feet = creature(seed).marks.filter((m) => {
        if (m.k !== 's' || m.tool !== 'pen') return false;
        const ys = m.p.filter((_, i) => i % 3 === 1);
        const xs = m.p.filter((_, i) => i % 3 === 0);
        // a small flat ring low on the page
        return (
          Math.min(...ys) > 610 &&
          Math.max(...xs) - Math.min(...xs) > 55 &&
          Math.max(...ys) - Math.min(...ys) > 25
        );
      });
      expect(feet, `seed ${seed}`).toHaveLength(2);
    }
  });
});
