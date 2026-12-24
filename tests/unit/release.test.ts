import { describe, expect, it } from 'vitest';
import { PAGES } from '../../src/content/curriculum';
import { placesOf } from '../../src/content/journeys';
import { RELEASED } from '../../src/content/release';

describe('the release list', () => {
  it('opens chapters in order from the prologue, with no gaps', () => {
    expect(RELEASED.chapters.length).toBeGreaterThan(0);
    RELEASED.chapters.forEach((c, i) => {
      expect(c).toBe(i);
    });
  });

  it('opens only chapters that have their pages', () => {
    for (const c of RELEASED.chapters) {
      const pages = PAGES.filter((p) => p.chapter === c && p.kind !== 'detour');
      expect(pages.length, `chapter ${c}`).toBe(c === 0 ? 1 : 5);
    }
  });

  it('opens only the modes that exist', () => {
    const known = ['pages', 'club', 'daily', 'leftovers', 'tower', 'workshop', 'homework'];
    for (const m of RELEASED.modes) expect(known).toContain(m);
  });

  it('opens only lines of the journeys that have a place with pages, and no line twice', () => {
    const known = new Set([6, 7, 8].flatMap((g) => placesOf(g as 6 | 7 | 8).map((p) => p.line)));
    for (const line of RELEASED.lines) expect(known, line).toContain(line);
    expect(new Set(RELEASED.lines).size).toBe(RELEASED.lines.length);
    for (const g of [6, 7, 8] as const)
      for (const place of placesOf(g))
        if (RELEASED.lines.includes(place.line))
          expect(place.pages.length, `${g} ${place.line}`).toBeGreaterThan(1);
  });
});
