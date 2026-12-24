/**
 * The journeys of groups 6, 7 and 8 (docs/GROUPS.md §4), as data: for every group its places, for every place
 * its pages, for every page the skills it asks and the levels it asks them at. The order inside a place is the
 * order the textbooks teach in. A new group is a new list here.
 *
 * Page ids are stable: saves refer to them. A page is written as its own key and its skills, each as
 * `skill:from-to` (the levels the page asks, see src/core/skills). What comes back in between is worked out:
 * the skills of the two pages before it. The last page of a place mixes what the place taught.
 */
import type { Group, PlaceDef } from '../core/journey';
import { type PageDef, type PageSkill, pageDef } from '../core/pages';
import { hasSkill } from '../core/skills/registry';

/** The lines of the program a place can be for, with the number its pages paint with and their backdrops. */
export const LINES = {
  fractions: { chapter: 11, themes: ['floating-market', 'cheese-market', 'vegetable-garden', 'cheese-cave'] },
  decimals: { chapter: 12, themes: ['bridge', 'cable-car', 'castle-stairs'] },
  percent: { chapter: 13, themes: ['cheese-market', 'floating-market', 'castle-gate'] },
  ratio: { chapter: 14, themes: ['windmill', 'vegetable-garden', 'meadow'] },
  numbers: { chapter: 15, themes: ['castle-gate', 'throne-room', 'ink-cellar'] },
  written: { chapter: 16, themes: ['tulips-on-paper', 'tulips-guided', 'tulips-own-cut'] },
  measure: { chapter: 17, themes: ['meadow', 'bridge', 'cows'] },
  data: { chapter: 18, themes: ['leftovers-mixed', 'leftovers-big', 'cheese-cave'] },
} as const;

export type Line = keyof typeof LINES;
export const LINE_ORDER: readonly Line[] = [
  'numbers',
  'written',
  'fractions',
  'decimals',
  'percent',
  'ratio',
  'measure',
  'data',
];

/** `frac.of:2-3` → the skill with its levels; `frac.of:2` asks one level. */
function skillOfText(text: string): PageSkill {
  const [skill = '', levels = '1'] = text.split(':');
  const [from, to] = levels.split('-').map(Number);
  return { skill, from: from ?? 1, to: to ?? from ?? 1 };
}

type PageLine = [key: string, ...own: string[]];

/** Pages that were left out because a skill they ask is not in this build: none, when all is well. */
export const LEFT_OUT: string[] = [];

/** A place from its pages. Pages whose skills are not in this build are left out, and so is an empty place. */
function place(group: Group, line: Line, short: string, lines: PageLine[]): PlaceDef | null {
  const id = `g${group}-${short}`;
  const look = LINES[line];
  const pages: PageDef[] = [];
  const before: PageSkill[][] = [];
  for (const [key, ...texts] of lines) {
    const own = texts.map(skillOfText);
    if (own.length === 0 || own.some((p) => !hasSkill(p.skill))) {
      LEFT_OUT.push(`${id}-${key}`);
      continue;
    }
    const test = key === 'test';
    // what comes back: the skills of the two pages before this one, each once, never one of its own
    const review: PageSkill[] = [];
    if (!test)
      for (const p of before.slice(-2).flat())
        if (!own.some((o) => o.skill === p.skill) && !review.some((r) => r.skill === p.skill)) review.push(p);
    pages.push(
      pageDef({
        id: `${id}-${key}`,
        chapter: look.chapter,
        kind: test ? 'test' : 'skills',
        theme: look.themes[pages.length % look.themes.length] as string,
        skills: { own, review },
      }),
    );
    if (!test) before.push(own);
  }
  return pages.length > 0 ? { id, group, line, pages } : null;
}

const group6 = (): (PlaceDef | null)[] => [
  place(6, 'numbers', 'num', [
    ['place1', 'num.place:1'],
    ['line1', 'num.line:1'],
    ['round1', 'num.round:1'],
    ['zeros1', 'num.zeros:1-2'],
    ['place2', 'num.place:2', 'num.line:2'],
    ['round2', 'num.round:2', 'num.estimate:1'],
    ['zeros2', 'num.zeros:3', 'num.estimate:2'],
    ['test', 'num.place:1-2', 'num.round:1-2', 'num.zeros:2-3', 'num.estimate:1-2'],
  ]),
  place(6, 'written', 'sum', [
    ['head1', 'add.mental:1-2'],
    ['add1', 'add.written:1'],
    ['add2', 'add.written:2-3'],
    ['sub1', 'sub.written:1'],
    ['sub2', 'sub.written:2-3'],
    ['mul1', 'mul.written:1'],
    ['mul2', 'mul.written:2-3'],
    ['head2', 'add.mental:3'],
    ['test', 'add.written:2-3', 'sub.written:2-3', 'mul.written:2-3'],
  ]),
  place(6, 'fractions', 'frac', [
    ['name1', 'frac.name:1-2'],
    ['name2', 'frac.name:2-3'],
    ['fill', 'frac.fill:1-3'],
    ['line', 'frac.line:1-2'],
    ['compare', 'frac.compare:1-2'],
    ['of1', 'frac.of:1'],
    ['of2', 'frac.of:2'],
    ['whole', 'frac.whole:1-2'],
    ['test', 'frac.fill:2-3', 'frac.line:1-2', 'frac.of:1-2', 'frac.whole:1-2'],
  ]),
  place(6, 'decimals', 'dec', [
    ['read1', 'dec.read:1-2'],
    ['read2', 'dec.read:2-3'],
    ['line', 'dec.line:1-2'],
    ['compare', 'dec.compare:1-2'],
    ['money', 'dec.addsub:1-2'],
    ['times', 'dec.times:1'],
    ['test', 'dec.read:2-3', 'dec.line:1-2', 'dec.compare:1-2', 'dec.addsub:1-2'],
  ]),
  place(6, 'ratio', 'ratio', [
    ['table1', 'ratio.table:1'],
    ['table2', 'ratio.table:2'],
    ['scale', 'ratio.scale:1'],
    ['price', 'ratio.price:1'],
    ['speed', 'ratio.speed:1'],
    ['test', 'ratio.table:1-2', 'ratio.scale:1', 'ratio.price:1', 'ratio.speed:1'],
  ]),
  place(6, 'measure', 'meas', [
    ['clock', 'meas.time:1'],
    ['howlong', 'meas.time:2'],
    ['seconds', 'meas.time:3'],
    ['length1', 'meas.length:1-2'],
    ['length2', 'meas.length:3'],
    ['weight', 'meas.weight:1-2'],
    ['volume', 'meas.volume:1-2'],
    ['around', 'meas.area:1'],
    ['area', 'meas.area:2'],
    ['test', 'meas.time:2-3', 'meas.length:2-3', 'meas.weight:1-2', 'meas.area:1-2'],
  ]),
  place(6, 'data', 'data', [
    ['read1', 'data.read:1'],
    ['read2', 'data.read:2'],
    ['read3', 'data.read:3'],
    ['test', 'data.read:1-3'],
  ]),
];

const group7 = (): (PlaceDef | null)[] => [
  place(7, 'numbers', 'num', [
    ['million', 'num.place:3'],
    ['line', 'num.line:3'],
    ['round', 'num.round:2-3'],
    ['zeros', 'num.zeros:3-4'],
    ['big', 'num.place:4'],
    ['estimate', 'num.estimate:2-3'],
    ['test', 'num.place:3-4', 'num.round:2-3', 'num.zeros:3-4', 'num.estimate:2-3'],
  ]),
  place(7, 'written', 'sum', [
    ['add', 'add.written:4', 'add.mental:3'],
    ['sub', 'sub.written:3-4'],
    ['mul1', 'mul.written:3'],
    ['mul2', 'mul.written:4'],
    ['mul3', 'mul.written:5'],
    ['div1', 'div.column:1'],
    ['div2', 'div.column:2'],
    ['test', 'add.written:4', 'sub.written:3-4', 'mul.written:4-5', 'div.column:1-2'],
  ]),
  place(7, 'fractions', 'frac', [
    ['of', 'frac.of:2-3'],
    ['whole', 'frac.whole:2-3'],
    ['mixed1', 'frac.mixed:1-2'],
    ['compare', 'frac.compare:3', 'frac.line:3'],
    ['equal1', 'frac.equal:1-2'],
    ['equal2', 'frac.equal:3'],
    ['add1', 'frac.addsub:1'],
    ['add2', 'frac.addsub:2'],
    ['add3', 'frac.addsub:3'],
    ['times1', 'frac.times:1'],
    ['times2', 'frac.times:2-3'],
    ['mixed2', 'frac.mixed:3'],
    ['test', 'frac.of:3', 'frac.equal:2-3', 'frac.addsub:2-3', 'frac.times:1-3', 'frac.mixed:2-3'],
  ]),
  place(7, 'decimals', 'dec', [
    ['read', 'dec.read:3', 'dec.line:3'],
    ['compare', 'dec.compare:3'],
    ['frac1', 'dec.frac:1-2'],
    ['frac2', 'dec.frac:3'],
    ['add1', 'dec.addsub:1-2'],
    ['add2', 'dec.addsub:3-4'],
    ['shift1', 'dec.shift:1-2'],
    ['shift2', 'dec.shift:3'],
    ['times1', 'dec.times:1-2'],
    ['times2', 'dec.times:3'],
    ['div', 'dec.div:1-2'],
    ['round', 'dec.round:1-2'],
    ['test', 'dec.frac:2-3', 'dec.addsub:3-4', 'dec.shift:2-3', 'dec.times:2-3', 'dec.div:1-2'],
  ]),
  place(7, 'percent', 'pct', [
    ['read', 'pct.read:1-2'],
    ['of1', 'pct.of:1'],
    ['of2', 'pct.of:2'],
    ['part', 'pct.part:1-2'],
    ['price1', 'pct.price:1'],
    ['rate', 'pct.rate:1'],
    ['over', 'pct.over:1-2'],
    ['of3', 'pct.of:3'],
    ['price2', 'pct.price:2'],
    ['test', 'pct.of:2-3', 'pct.part:1-2', 'pct.price:1-2', 'pct.rate:1'],
  ]),
  place(7, 'ratio', 'ratio', [
    ['table', 'ratio.table:2-3'],
    ['per1', 'ratio.per:1-2'],
    ['per2', 'ratio.per:3'],
    ['scale1', 'ratio.scale:2'],
    ['scale2', 'ratio.scale:3'],
    ['scale3', 'ratio.scale:4'],
    ['money', 'ratio.money:1-2'],
    ['speed1', 'ratio.speed:1-2'],
    ['speed2', 'ratio.speed:3'],
    ['price', 'ratio.price:2'],
    ['test', 'ratio.table:2-3', 'ratio.per:2-3', 'ratio.scale:2-4', 'ratio.speed:2-3'],
  ]),
  place(7, 'measure', 'meas', [
    ['length', 'meas.length:3-4'],
    ['weight', 'meas.weight:2-3'],
    ['volume', 'meas.volume:2-3'],
    ['time', 'meas.time:3-4'],
    ['area1', 'meas.area:2-3'],
    ['area2', 'meas.area:4'],
    ['box1', 'meas.box:1'],
    ['box2', 'meas.box:2'],
    ['test', 'meas.length:3-4', 'meas.time:3-4', 'meas.area:3-4', 'meas.box:1-2'],
  ]),
  place(7, 'data', 'data', [
    ['read', 'data.read:3'],
    ['line', 'data.read:4'],
    ['mean1', 'data.mean:1'],
    ['mean2', 'data.mean:2'],
    ['test', 'data.read:3-4', 'data.mean:1-2'],
  ]),
];

const group8 = (): (PlaceDef | null)[] => [
  place(8, 'numbers', 'num', [
    ['big', 'num.place:4'],
    ['round', 'num.round:3-4'],
    ['order1', 'num.order:1'],
    ['order2', 'num.order:2'],
    ['order3', 'num.order:3'],
    ['divis1', 'num.divis:1'],
    ['divis2', 'num.divis:2'],
    ['estimate', 'num.estimate:3', 'num.zeros:4'],
    ['test', 'num.round:3-4', 'num.order:1-3', 'num.divis:1-2', 'num.estimate:3'],
  ]),
  place(8, 'written', 'sum', [
    ['mul', 'mul.written:4-5'],
    ['div1', 'div.column:1-2'],
    ['div2', 'div.column:2'],
    ['div3', 'div.column:3'],
    ['test', 'add.written:4', 'sub.written:4', 'mul.written:5', 'div.column:2-3'],
  ]),
  place(8, 'fractions', 'frac', [
    ['again', 'frac.of:3-4', 'frac.whole:3'],
    ['equal', 'frac.equal:3-4', 'frac.mixed:3'],
    ['add1', 'frac.addsub:3'],
    ['add2', 'frac.addsub:4'],
    ['add3', 'frac.addsub:5'],
    ['times1', 'frac.times:2-3'],
    ['times2', 'frac.times:4'],
    ['times3', 'frac.times:5'],
    ['div1', 'frac.div:1'],
    ['div2', 'frac.div:2'],
    ['div3', 'frac.div:3'],
    ['test', 'frac.addsub:4-5', 'frac.times:4-5', 'frac.div:1-3', 'frac.of:4'],
  ]),
  place(8, 'decimals', 'dec', [
    ['frac', 'dec.frac:3-4'],
    ['shift', 'dec.shift:3'],
    ['add', 'dec.addsub:4'],
    ['times', 'dec.times:3'],
    ['div1', 'dec.div:2'],
    ['div2', 'dec.div:3'],
    ['div3', 'dec.div:4'],
    ['round', 'dec.round:2-3'],
    ['test', 'dec.frac:3-4', 'dec.times:3', 'dec.div:2-4', 'dec.round:2-3'],
  ]),
  place(8, 'percent', 'pct', [
    ['again', 'pct.of:2-3', 'pct.part:2'],
    ['part', 'pct.part:3'],
    ['price', 'pct.price:2-3'],
    ['rate', 'pct.rate:2'],
    ['total1', 'pct.total:1'],
    ['total2', 'pct.total:2'],
    ['old', 'pct.total:3'],
    ['of4', 'pct.of:4'],
    ['over', 'pct.over:2-3'],
    ['rise', 'pct.rate:3'],
    ['offer1', 'pct.offer:1'],
    ['offer2', 'pct.offer:2'],
    ['test', 'pct.price:2-3', 'pct.rate:2-3', 'pct.total:1-3', 'pct.over:2-3', 'pct.offer:1-2'],
  ]),
  place(8, 'ratio', 'ratio', [
    ['per', 'ratio.per:2-3'],
    ['table1', 'ratio.table:3'],
    ['table2', 'ratio.table:4'],
    ['scale1', 'ratio.scale:4'],
    ['scale2', 'ratio.scale:5'],
    ['price1', 'ratio.price:2-3'],
    ['price2', 'ratio.price:4'],
    ['money', 'ratio.money:2', 'ratio.speed:3'],
    ['test', 'ratio.table:3-4', 'ratio.scale:4-5', 'ratio.price:3-4', 'ratio.per:2-3'],
  ]),
  place(8, 'measure', 'meas', [
    ['length', 'meas.length:4', 'meas.weight:3'],
    ['volume', 'meas.volume:3'],
    ['area1', 'meas.area:3-4'],
    ['area2', 'meas.area:5'],
    ['box1', 'meas.box:2'],
    ['box2', 'meas.box:3'],
    ['time', 'meas.time:4'],
    ['zones', 'meas.time:5'],
    ['test', 'meas.volume:3', 'meas.area:4-5', 'meas.box:2-3', 'meas.time:4-5'],
  ]),
  place(8, 'data', 'data', [
    ['line', 'data.read:4'],
    ['circle', 'data.read:5'],
    ['mean1', 'data.mean:2'],
    ['mean2', 'data.mean:3'],
    ['test', 'data.read:4-5', 'data.mean:2-3'],
  ]),
];

const built = new Map<Group, PlaceDef[]>();

/** The places of a group's journey, in the order they stand on its map. */
export function placesOf(group: Group): PlaceDef[] {
  let places = built.get(group);
  if (!places) {
    const all = group === 6 ? group6() : group === 7 ? group7() : group8();
    places = all.filter((p): p is PlaceDef => p !== null);
    built.set(group, places);
  }
  return places;
}

/** The line of the program a place is for. */
export const lineOf = (p: PlaceDef): Line => p.line as Line;

const PAGE_ID = /^g([678])-[a-z]+-[a-z0-9]+$/;

/** True for the id of a page of a journey. */
export const isJourneyPage = (id: string): boolean => PAGE_ID.test(id);

/** The place a journey page belongs to, or null for any other page. */
export function placeOfPage(id: string): PlaceDef | null {
  const m = PAGE_ID.exec(id);
  if (!m) return null;
  return placesOf(Number(m[1]) as Group).find((p) => p.pages.some((x) => x.id === id)) ?? null;
}

export function journeyPage(id: string): PageDef | null {
  return placeOfPage(id)?.pages.find((p) => p.id === id) ?? null;
}
