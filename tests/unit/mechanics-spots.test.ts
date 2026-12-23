import { describe, expect, it } from 'vitest';
import type { Rect } from '../../src/core/layout';
import type { FrameCache } from '../../src/draw/living';
import { newDrawing } from '../../src/draw/model';
import { SPOT_DRIFT, SPOT_SIZE, spotPlaces } from '../../src/mechanics/spots';
import { StampView } from '../../src/mechanics/stamp';

/** The part of a page the picture of a sum is drawn in (src/scenes/play.ts). */
const AREA: Rect = { x: 70, y: 286, w: 860, h: 560 };

interface Laid {
  seats: { x: number; y: number; row: number; col: number; turn: number | null }[];
  groups: Rect[];
  cell: number;
}

function lay(rows: number, perRow: number, look: 'cow' | 'pen'): Laid {
  const view = new StampView(null as unknown as FrameCache, newDrawing('spot', 'prop', 0), AREA);
  view.setup({ rows, perRow, support: 'see', picture: 'groups', look });
  return view as unknown as Laid;
}

/** How far a point lies inside a box with rounded corners (below zero: outside it). */
function inside(box: Rect, r: number, x: number, y: number): number {
  const rad = Math.min(r, box.w / 2, box.h / 2);
  const dx = Math.max(box.x + rad - x, x - (box.x + box.w - rad), 0);
  const dy = Math.max(box.y + rad - y, y - (box.y + box.h - rad), 0);
  if (dx > 0 && dy > 0) return rad - Math.hypot(dx, dy);
  return Math.min(x - box.x, box.x + box.w - x, y - box.y, box.y + box.h - y);
}

describe('where a cow’s spots lie', () => {
  it('gives every spot a place, and the same sum the same cows', () => {
    expect(spotPlaces(4, 6)).toHaveLength(24);
    expect(spotPlaces(4, 6)).toEqual(spotPlaces(4, 6));
    expect(spotPlaces(4, 6)).not.toEqual(spotPlaces(6, 4));
  });

  it('keeps a spot near the middle of its patch, so two neighbours never touch', () => {
    for (const p of spotPlaces(10, 10)) expect(Math.hypot(p.dx, p.dy)).toBeLessThanOrEqual(SPOT_DRIFT);
    expect(SPOT_SIZE + 2 * SPOT_DRIFT).toBeLessThan(1);
  });

  it('never turns all the spots of a sum the same way', () => {
    for (let cows = 1; cows <= 10; cows++) {
      for (let perCow = 1; perCow <= 10; perCow++) {
        if (cows * perCow < 2) continue;
        const turns = new Set(spotPlaces(cows, perCow).map((p) => p.turn.toFixed(2)));
        expect(turns.size, `${cows} × ${perCow}`).toBeGreaterThan(Math.min(cows * perCow, 3) - 1);
      }
    }
  });

  it('turns the spots every way, and no two cows alike', () => {
    const places = spotPlaces(3, 8);
    const turns = places.map((p) => p.turn);
    for (const q of [0, 1, 2, 3]) {
      expect(turns.some((a) => Math.floor(a / (Math.PI / 2)) === q)).toBe(true);
    }
    const cow = (n: number) => places.slice(n * 8, n * 8 + 8);
    expect(cow(0)).not.toEqual(cow(1));
    expect(cow(1)).not.toEqual(cow(2));
  });
});

describe('spots on the cows of a sum', () => {
  it('lie flat and turned, off the squares, inside the cow and apart from each other', () => {
    for (let rows = 1; rows <= 10; rows++) {
      for (let perRow = 1; perRow <= 10; perRow++) {
        const { seats, groups, cell } = lay(rows, perRow, 'cow');
        const half = (SPOT_SIZE * cell) / 2;
        expect(seats).toHaveLength(rows * perRow);
        for (const s of seats) {
          expect(s.turn).not.toBeNull();
          const body = groups[s.row] as Rect;
          // the spot's middle is half a spot above where a standing creature's feet would be
          const room = inside(body, Math.min(60, body.h * 0.3), s.x, s.y - half);
          expect(room, `${rows} × ${perRow}: a spot sticks out of its cow`).toBeGreaterThanOrEqual(half);
          for (const o of seats) {
            if (o === s || o.row !== s.row) continue;
            const apart = Math.hypot(o.x - s.x, o.y - s.y);
            expect(apart, `${rows} × ${perRow}: two spots touch`).toBeGreaterThan(SPOT_SIZE * cell);
          }
        }
      }
    }
  });

  it('are not in line with each other', () => {
    const { seats } = lay(2, 6, 'cow');
    const firstRow = seats.filter((s) => s.row === 0 && s.col < 3);
    expect(new Set(firstRow.map((s) => Math.round(s.y))).size).toBeGreaterThan(1);
    expect(new Set(seats.map((s) => (s.turn ?? 0).toFixed(2))).size).toBe(seats.length);
  });

  it('leave creatures in a pen standing in line', () => {
    const { seats } = lay(2, 6, 'pen');
    for (const s of seats) expect(s.turn).toBeNull();
    const firstRow = seats.filter((s) => s.row === 0 && s.col < 3);
    expect(new Set(firstRow.map((s) => s.y)).size).toBe(1);
    const [a, b, c] = firstRow as [Laid['seats'][0], Laid['seats'][0], Laid['seats'][0]];
    expect(b.x - a.x).toBeCloseTo(c.x - b.x, 6);
  });
});
