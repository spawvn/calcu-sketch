/**
 * How a drawing is shown when it stands on its own: a cow's spot on a cow, everything else as it is.
 */
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { PAGE_DRAWINGS } from '../../src/app/flow';
import { COW_BODY, COW_HEAD, COW_SPOTS, cow, doodleFor, standIn } from '../../src/draw/doodles';
import { FrameCache, type Living } from '../../src/draw/living';
import { bounds, type Drawing, newDrawing } from '../../src/draw/model';
import { isWorn, livingOf, roomFor } from '../../src/draw/shown';
import { en } from '../../src/i18n/en';
import { nl } from '../../src/i18n/nl';
import { ClubScene } from '../../src/scenes/club';

function drawn(id: string, kind: Drawing['kind'] = 'prop'): Drawing {
  const d = newDrawing(id, kind, 1);
  const doodle = doodleFor(id, 3, true);
  d.marks = doodle.marks;
  d.move = 'roll';
  return d;
}

describe('a drawing shown on its own', () => {
  it("only a cow's spot is worn by something else, also when the game drew it", () => {
    expect(isWorn({ id: 'c1.spot' })).toBe(true);
    expect(isWorn(standIn('c1.spot', 'prop'))).toBe(true);
    const others = ['hero', 'helper', 'name', 'free-3', 'monster-1', 'builtin-hero'];
    for (const ask of Object.values(PAGE_DRAWINGS)) if (ask.id !== 'c1.spot') others.push(ask.id);
    expect(others.length).toBeGreaterThan(12);
    for (const id of others) {
      expect(isWorn({ id }), id).toBe(false);
      expect(roomFor({ id }), id).toBe(1);
    }
    expect(roomFor({ id: 'c1.spot' })).toBeGreaterThan(1);
  });

  it('the spot comes to life as a cow that wears it in a few places and moves as the spot was told to', () => {
    const spot = drawn('c1.spot');
    const cache = new FrameCache();
    const wearer = livingOf(spot, cache);
    expect(wearer.drawing.id).toBe('builtin-cow');
    expect(wearer.move).toBe('roll');
    expect(wearer.worn).toHaveLength(COW_SPOTS.length);
    for (const [i, w] of wearer.worn.entries()) {
      const at = COW_SPOTS[i] as (typeof COW_SPOTS)[number];
      // the player's own drawing, lying flat, its middle where the cow has room for it
      expect(w.drawing).toBe(spot);
      expect(w.turn).toBe(at.turn);
      expect(w.size).toBe(at.size);
      expect(w.x).toBe(at.x);
      expect(w.y - w.size / 2).toBe(at.y);
      expect(w.worn).toHaveLength(0);
      // it keeps still on her: it has no little motion of its own to drift off her side with
      expect(w.held).toBe(true);
    }
    expect(wearer.held).toBe(false);
    // the drawing itself is not touched
    expect(spot.marks).toEqual(drawn('c1.spot').marks);
  });

  it('in the club the cow gets more room than the others, and in a full club no more than her place in the row', () => {
    const others = [
      'c1.boat',
      'c2.bench',
      'c2.fish',
      'c3.kite',
      'c3.balloon',
      'c4.cheese',
      'c4.cake',
      'c5.key',
    ];
    const cast = (n: number): Drawing[] => [
      drawn('hero', 'hero'),
      drawn('helper', 'helper'),
      drawn('c1.spot'),
      ...Array.from({ length: n - 3 }, (_, i) => drawn(others[i % others.length] as string)),
    ];
    for (const n of [3, 5, 10, 11, 12, 18, 24]) {
      const club = new ClubScene(cast(n), 1);
      const cowAt = club.members.findIndex((m) => m.l.drawing.id === 'builtin-cow');
      const cowIs = club.members[cowAt]?.l as Living;
      const plain = club.members.find((m) => m.l.worn.length === 0 && m.l.drawing.kind === 'prop')?.l;
      const next = club.members[cowAt + 1]?.l;
      // never smaller than a plain drawing beside her
      if (plain) expect(cowIs.size, `${n}`).toBeGreaterThanOrEqual(plain.size);
      if (n <= 10)
        expect(cowIs.size, `${n}`).toBeCloseTo((plain?.size ?? 150) * roomFor({ id: 'c1.spot' }), 5);
      // and she and her neighbour in the row overlap by no more than a sliver
      if (next && next.y === cowIs.y) {
        const apart = next.x - cowIs.x;
        expect((cowIs.width + next.width) / 2 - apart, `${n}`).toBeLessThan(apart * 0.12);
      }
    }
  });

  it('every other drawing comes to life as itself', () => {
    for (const id of ['c2.boat', 'c5.crown', 'hero']) {
      const d = drawn(id);
      const l = livingOf(d, new FrameCache());
      expect(l.drawing, id).toBe(d);
      expect(l.worn, id).toHaveLength(0);
    }
  });

  it("the cow's spots lie on her body, clear of her head and of each other", () => {
    expect(COW_SPOTS.length).toBeGreaterThanOrEqual(3);
    const b = COW_BODY;
    for (const [i, s] of COW_SPOTS.entries()) {
      const r = s.size / 2;
      expect(s.x - r, `spot ${i} left`).toBeGreaterThanOrEqual(b.x + 8);
      expect(s.x + r, `spot ${i} right`).toBeLessThanOrEqual(b.x + b.w - 8);
      expect(s.y - r, `spot ${i} top`).toBeGreaterThanOrEqual(b.y + 8);
      expect(s.y + r, `spot ${i} bottom`).toBeLessThanOrEqual(b.y + b.h - 8);
      const toHead = Math.hypot(s.x - COW_HEAD.x, s.y - COW_HEAD.y);
      expect(toHead, `spot ${i} and the head`).toBeGreaterThan(Math.max(COW_HEAD.rx, COW_HEAD.ry) + r);
      for (const [j, o] of COW_SPOTS.entries()) {
        if (j <= i) continue;
        expect(Math.hypot(s.x - o.x, s.y - o.y), `spots ${i} and ${j}`).toBeGreaterThan(r + o.size / 2);
      }
    }
  });

  it('the cow is a whole cow: a body, a head with two eyes, and the same every time', () => {
    const d = cow();
    expect(d).toEqual(cow());
    expect(d.marks.filter((m) => m.k === 'e')).toHaveLength(2);
    const box = bounds({ marks: d.marks });
    expect(box).not.toBeNull();
    if (!box) return;
    // her legs reach below her body, and her head stands out in front
    expect(box.y + box.h).toBeGreaterThan(COW_BODY.y + COW_BODY.h + 80);
    expect(box.x + box.w).toBeGreaterThan(COW_BODY.x + COW_BODY.w + 40);
  });

  it('the cow looks to the right, the way a living drawing is taken to face: she walks head first', () => {
    expect(COW_HEAD.x).toBeGreaterThan(COW_BODY.x + COW_BODY.w * 0.9);
    // and she stands in the middle of her page, tail and ears counted
    const box = bounds({ marks: cow().marks });
    if (!box) throw new Error('a cow with no marks');
    expect(Math.abs(box.x + box.w / 2 - 500)).toBeLessThan(60);
  });

  it('every drawing the adventure asks for has a title in both languages', () => {
    const ids = ['hero', 'helper', 'name', ...Object.values(PAGE_DRAWINGS).map((p) => p.id)];
    for (const id of ids) {
      const key = `drawing.${id}`;
      for (const [lang, text] of [
        ['nl', (nl as Record<string, string>)[key]],
        ['en', (en as Record<string, string>)[key]],
      ] as const) {
        expect(text, `${key} in ${lang}`).toBeTruthy();
        // a title is a few words under a small picture, not a sentence
        expect((text as string).length, `${key} in ${lang}`).toBeLessThanOrEqual(20);
      }
    }
    for (const ask of Object.values(PAGE_DRAWINGS)) expect(ask.title).toBe(`drawing.${ask.id}`);
  });
});
