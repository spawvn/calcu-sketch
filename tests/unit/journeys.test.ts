import { describe, expect, it } from 'vitest';
import {
  isJourneyPage,
  journeyPage,
  LEFT_OUT,
  LINES,
  placeOfPage,
  placesOf,
} from '../../src/content/journeys';
import {
  GROUPS,
  markPage,
  newJourney,
  pageOpen,
  placeStatus,
  shareOf,
  starsOf,
} from '../../src/core/journey';
import { newLearner } from '../../src/core/learner';
import { SKILLS, skillOf } from '../../src/core/skills/registry';
import { en } from '../../src/i18n/en';
import { nl } from '../../src/i18n/nl';
import { finish, open, view } from '../sim/drive';

const places = GROUPS.flatMap((g) => placesOf(g));
const pages = places.flatMap((p) => p.pages);

describe('the journeys of groups 6 to 8', () => {
  it('has a place for every line a group is taught, and leaves no page out', () => {
    expect(LEFT_OUT).toEqual([]);
    expect(placesOf(6).map((p) => p.line)).toEqual([
      'numbers',
      'written',
      'fractions',
      'decimals',
      'ratio',
      'measure',
      'data',
    ]);
    for (const g of [7, 8] as const)
      expect(placesOf(g).map((p) => p.line)).toEqual([
        'numbers',
        'written',
        'fractions',
        'decimals',
        'percent',
        'ratio',
        'measure',
        'data',
      ]);
  });

  it('gives every page an id of its own that leads back to it', () => {
    const ids = pages.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const place of places)
      for (const page of place.pages) {
        expect(isJourneyPage(page.id), page.id).toBe(true);
        expect(page.id.startsWith(`${place.id}-`), page.id).toBe(true);
        expect(placeOfPage(page.id)).toBe(place);
        expect(journeyPage(page.id)).toBe(page);
        expect(page.chapter).toBe(LINES[place.line as keyof typeof LINES].chapter);
      }
    for (const id of ['c1p1', 'p0', 'daily', 'tower', 'g9-frac-name1', 'g6-nope-x'])
      expect(journeyPage(id), id).toBeNull();
  });

  it('asks only skills that exist, at levels they have', () => {
    for (const page of pages) {
      const plan = page.skills;
      if (!plan) throw new Error(`${page.id}: a page of a journey asks skills`);
      expect(plan.own.length, page.id).toBeGreaterThan(0);
      for (const s of [...plan.own, ...plan.review]) {
        const skill = skillOf(s.skill);
        expect(s.from, `${page.id} ${s.skill}`).toBeGreaterThanOrEqual(1);
        expect(s.to, `${page.id} ${s.skill}`).toBeGreaterThanOrEqual(s.from);
        expect(s.to, `${page.id} ${s.skill}`).toBeLessThanOrEqual(skill.levels);
      }
      // what comes back is never what the page is about
      for (const r of plan.review)
        expect(
          plan.own.some((o) => o.skill === r.skill),
          page.id,
        ).toBe(false);
    }
  });

  it('uses every skill and every level of it somewhere', () => {
    const asked = new Map<string, Set<number>>();
    for (const page of pages)
      for (const s of page.skills?.own ?? []) {
        const levels = asked.get(s.skill) ?? new Set<number>();
        for (let l = s.from; l <= s.to; l++) levels.add(l);
        asked.set(s.skill, levels);
      }
    for (const [id, skill] of SKILLS) {
      const levels = asked.get(id);
      expect(levels, id).toBeDefined();
      for (let l = 1; l <= skill.levels; l++) expect(levels?.has(l), `${id} level ${l}`).toBe(true);
    }
  });

  it('has a name in both languages for every skill and every line', () => {
    for (const id of SKILLS.keys())
      for (const table of [en, nl] as Record<string, string>[]) expect(table[`title.${id}`], id).toBeTruthy();
    for (const line of Object.keys(LINES))
      for (const table of [en, nl] as Record<string, string>[])
        expect(table[`line.${line}`], line).toBeTruthy();
  });

  it('ends every place with a page that mixes what it taught', () => {
    for (const place of places) {
      const last = place.pages.at(-1);
      expect(last?.kind, place.id).toBe('test');
      expect(place.pages.filter((p) => p.kind === 'test').length, place.id).toBe(1);
      expect(place.pages.length, place.id).toBeGreaterThanOrEqual(4);
    }
  });

  it('can be played to the end, page after page, by a player who gets everything right', () => {
    for (const page of pages) {
      const d = finish(open(page, newLearner(), page.id));
      expect(d.session.finished, page.id).toBe(true);
      expect(d.session.dabs.planned, page.id).toBeGreaterThanOrEqual(6);
    }
  });

  it('starts a page with a sum of the page, at its first level', () => {
    for (const page of pages) {
      const v = view(open(page, newLearner(), `first:${page.id}`));
      const own = page.skills?.own ?? [];
      expect(
        own.map((o) => o.skill),
        page.id,
      ).toContain(v.skill?.id);
      const mine = own.find((o) => o.skill === v.skill?.id);
      expect(v.skill?.level, page.id).toBe(mine?.from);
    }
  });

  it('opens every page with a picture on the sheet, for a player who is new to it', () => {
    // A sum alone on its card leaves the page behind it empty. Every skill shows its level before it asks it bare.
    const none: string[] = [];
    for (const page of pages) {
      const v = view(open(page, newLearner(), `first:${page.id}`));
      if (!v.skill?.model) none.push(`${page.id} (${v.skill?.id} ${v.skill?.level} ${v.skill?.support})`);
    }
    expect(none).toEqual([]);
  });
});

describe('progress through a journey', () => {
  const place = placesOf(6)[0];
  if (!place) throw new Error('group 6 has places');
  const [first, second, third] = place.pages;
  if (!first || !second || !third) throw new Error('a place has pages');

  it('opens the pages of a place one after another', () => {
    let state = newJourney();
    expect(pageOpen(place, state, first.id)).toBe(true);
    expect(pageOpen(place, state, second.id)).toBe(false);
    expect(placeStatus(place, state)).toMatchObject({ done: 0, next: first.id, finished: false });
    state = markPage(state, first.id, 0.5, 100);
    expect(pageOpen(place, state, second.id)).toBe(true);
    expect(pageOpen(place, state, third.id)).toBe(false);
    expect(placeStatus(place, state)).toMatchObject({ done: 1, next: second.id });
    expect(pageOpen(place, { ...state, allOpen: true }, third.id)).toBe(true);
    expect(pageOpen(place, state, 'c1p1')).toBe(false);
  });

  it('keeps the best result of a page, and how often it was finished', () => {
    let state = markPage(newJourney(), first.id, 0.5, 100);
    expect(starsOf(state.done[first.id])).toBe(1);
    state = markPage(state, first.id, 0.95, 101);
    state = markPage(state, first.id, 0.7, 102);
    expect(state.done[first.id]).toEqual({ times: 3, best: 0.95, day: 102 });
    expect(starsOf(state.done[first.id])).toBe(3);
    expect(starsOf(undefined)).toBe(0);
    expect(shareOf(14, 10)).toBe(0.7);
    expect(shareOf(0, 0)).toBe(0);
  });

  it('finishes a place when its last page is done', () => {
    let state = newJourney();
    for (const p of place.pages) state = markPage(state, p.id, 1, 100);
    expect(placeStatus(place, state)).toMatchObject({ next: null, finished: true, done: place.pages.length });
  });
});
