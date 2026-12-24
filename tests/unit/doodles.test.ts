/**
 * The ready-made doodles: "surprise me" draws what the prompt asks for, one of its looks at each tap, and the
 * stand-in for a drawing that was never made is the same one every time.
 */
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { PAGE_DRAWINGS } from '../../src/app/flow';
import { PAGE_H, PAGE_W } from '../../src/core/layout';
import { creature, doodleFor, hasOwnDoodle, lookOf as look } from '../../src/draw/doodles';
import { type DrawingKind, newDrawing, visibleMarks } from '../../src/draw/model';
import { StudioScene } from '../../src/scenes/studio';

/** Every drawing the adventure asks for by name. The helper is left out: any creature is a helper. */
const ASKED = ['hero', 'name', ...Object.values(PAGE_DRAWINGS).map((p) => p.id)];

function studio(id: string, kind: DrawingKind) {
  const d = newDrawing(id, kind, 1);
  const scene = new StudioScene(d, () => {});
  // a scope that runs everything at once; the layers stay null, so nothing is painted
  (scene as unknown as { scope: unknown }).scope = {
    run: async (_ms: number, fn: (k: number) => void) => fn(1),
    wait: async () => {},
  };
  return { d, scene };
}

describe('the ready-made doodles', () => {
  it('every drawing the adventure asks for has a doodle of its own, not a creature', () => {
    expect(ASKED.length).toBeGreaterThan(10);
    for (const id of ASKED) {
      expect(hasOwnDoodle(id), id).toBe(true);
      for (const seed of [1, 2, 3])
        expect(look(doodleFor(id, seed, true)), id).not.toBe(look(creature(seed)));
    }
    for (const id of ['helper', 'free-3', 'monster-1']) expect(hasOwnDoodle(id), id).toBe(false);
  });

  it('the stand-in for a drawing that was never made is the same one every time', () => {
    for (const id of ASKED) {
      expect(doodleFor(id), id).toEqual(doodleFor(id));
      // and it is the first look, whatever the seed: only a surprise takes another
      for (const seed of [1, 2, 3, 4, 5]) expect(look(doodleFor(id, seed)), id).toBe(look(doodleFor(id)));
    }
  });

  it('a surprise is one of several looks, and all of it is on the page', () => {
    for (const id of ASKED) {
      const looks = new Set<string>();
      for (let seed = 1; seed <= 40; seed++) {
        const d = doodleFor(id, seed, true);
        looks.add(look(d));
        expect(d.marks.length, id).toBeGreaterThan(1);
        // the outermost points of all its lines and eyes
        let x0 = PAGE_W;
        let x1 = 0;
        let y0 = PAGE_H;
        let y1 = 0;
        for (const m of d.marks) {
          if (m.k === 's') {
            for (let i = 0; i < m.p.length; i += 3) {
              x0 = Math.min(x0, m.p[i] as number);
              x1 = Math.max(x1, m.p[i] as number);
              y0 = Math.min(y0, m.p[i + 1] as number);
              y1 = Math.max(y1, m.p[i + 1] as number);
            }
          } else if (m.k === 'e') {
            x0 = Math.min(x0, m.x - m.r);
            x1 = Math.max(x1, m.x + m.r);
            y0 = Math.min(y0, m.y - m.r);
            y1 = Math.max(y1, m.y + m.r);
          }
        }
        expect(Math.min(x0, y0), `${id} ${seed}`).toBeGreaterThan(20);
        expect(x1, `${id} ${seed}`).toBeLessThan(PAGE_W - 20);
        expect(y1, `${id} ${seed}`).toBeLessThan(PAGE_H - 20);
      }
      expect(looks.size, id).toBeGreaterThan(2);
    }
  });
});

describe('"surprise me" draws what the page asks for', () => {
  it('a boat for the boat, a spot for the spot, a key for the key', async () => {
    for (const ask of Object.values(PAGE_DRAWINGS)) {
      const { d, scene } = studio(ask.id, ask.kind);
      await scene.surprise(7);
      expect(visibleMarks(d), ask.id).toEqual(doodleFor(ask.id, 7, true).marks);
      expect(look({ marks: visibleMarks(d), move: d.move }), ask.id).not.toBe(look(creature(7)));
      expect(d.builtin, ask.id).toBe(true);
    }
  });

  it('a hero for the hero and a flourish for the name', async () => {
    for (const id of ['hero', 'name'] as const) {
      const { d, scene } = studio(id, id);
      await scene.surprise(7);
      expect(visibleMarks(d), id).toEqual(doodleFor(id, 7, true).marks);
    }
  });

  it('a creature where nothing in particular is asked: the helper, a free page, a monster', async () => {
    for (const [id, kind] of [
      ['helper', 'helper'],
      ['free-1', 'free'],
      ['monster-1', 'monster'],
    ] as const) {
      const { d, scene } = studio(id, kind);
      await scene.surprise(7);
      expect(visibleMarks(d), id).toEqual(creature(7).marks);
    }
  });

  it('the next tap never gives the same look again', async () => {
    for (const id of ['c2.boat', 'c4.tulip', 'c5.key']) {
      const { d, scene } = studio(id, 'prop');
      let last = '';
      for (let tap = 0; tap < 40; tap++) {
        await scene.surprise();
        const now = look({ marks: visibleMarks(d), move: d.move });
        expect(now, `${id}, tap ${tap}`).not.toBe(last);
        last = now;
      }
    }
  });
});
