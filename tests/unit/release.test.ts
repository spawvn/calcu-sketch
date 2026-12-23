import { describe, expect, it } from 'vitest';
import { PAGES } from '../../src/content/curriculum';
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
});
