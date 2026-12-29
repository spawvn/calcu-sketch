/**
 * The maths side of every page of the story (docs/PLAN.md §3.6 and §3.7), as data: what each page's own step
 * is, its ceiling, its pictures, its probes, its example sums. Scenes, jokes and wording live elsewhere.
 *
 * Page ids are stable: saves and the answer log refer to them.
 */
import { remId, splitId, splitMulId, tensDivId, tensMulId } from '../core/items';
import { type PageDef, pageDef, type Slot } from '../core/pages';

const repeat = (count: number, slot: Slot): Slot[] => Array.from({ length: count }, () => ({ ...slot }));

/** The prologue: the first stamp, two rows of three, with the helper the player has just drawn. */
const prologue: PageDef = pageDef({
  id: 'p0',
  chapter: 0,
  kind: 'prologue',
  theme: 'blank-page',
  counts: false,
  script: [{ r: 'firstStamp' }],
  timeStop: false,
  drawing: true,
  examples: ['m:2:3'],
});

/** 1. The Polder: table facts as rows and as groups, turn-around facts, new facts from anchor facts. */
const polder: PageDef[] = [
  pageDef({
    id: 'c1p1',
    chapter: 1,
    kind: 'fact',
    theme: 'meadow',
    own: [{ type: 'mul', pair: 'none' }],
    newFacts: true,
    ceiling: { support: 'see', small: 1, big: 1 },
    pictures: { mul: 'rows', div: 'sharing' },
    probes: { op: 'mul', untilTable: 4 },
    reviews: ['mul'],
  }),
  pageDef({
    id: 'c1p2',
    chapter: 1,
    kind: 'fact',
    theme: 'cows',
    own: [{ type: 'mul', pair: 'turn' }],
    newFacts: true,
    ceiling: { support: 'see', small: 1, big: 1 },
    pictures: { mul: 'groups', div: 'sharing' },
    probes: { op: 'mul', untilTable: 8 },
    reviews: ['mul'],
    drawing: true,
  }),
  pageDef({
    id: 'c1p3',
    chapter: 1,
    kind: 'fact',
    theme: 'vegetable-garden',
    own: [{ type: 'mul', pair: 'anchor' }],
    newFacts: true,
    ceiling: { support: 'half', small: 1, big: 1 },
    reviews: ['mul'],
    drawing: true,
    examples: ['m:5:7', 'm:6:7'],
  }),
  pageDef({
    id: 'c1p4',
    chapter: 1,
    kind: 'fact',
    theme: 'windmill',
    own: [{ type: 'mul', pair: 'none' }],
    newFacts: true,
    reviews: ['mul'],
  }),
  pageDef({
    id: 'c1boss',
    chapter: 1,
    kind: 'boss',
    theme: 'snurk',
    script: repeat(10, { r: 'fact', op: 'mul' }),
    reviews: ['mul'],
    timeStop: false,
  }),
];

/** 2. The Canals: division facts as small monsters, both meanings of division, fact families. */
const canals: PageDef[] = [
  pageDef({
    id: 'c2p1',
    chapter: 2,
    kind: 'fact',
    theme: 'boats',
    own: [{ type: 'div', pair: 'none' }],
    newFacts: true,
    ceiling: { support: 'see', small: 1, big: 1 },
    pictures: { mul: 'rows', div: 'sharing' },
    opensWithPicture: true,
    probes: { op: 'div', untilTable: 4 },
    drawing: true,
    examples: ['d:42:7'],
  }),
  pageDef({
    id: 'c2p2',
    chapter: 2,
    kind: 'fact',
    theme: 'bridge',
    own: [{ type: 'div', pair: 'family' }],
    newFacts: true,
    ceiling: { support: 'half', small: 1, big: 1 },
    pictures: { mul: 'rows', div: 'sharing' },
    probes: { op: 'div', untilTable: 8 },
    examples: ['m:6:7', 'd:42:7', 'd:42:6'],
  }),
  pageDef({
    id: 'c2p3',
    chapter: 2,
    kind: 'fact',
    theme: 'lock',
    own: [{ type: 'div', pair: 'none' }],
    newFacts: true,
    ceiling: { support: 'half', small: 1, big: 1 },
    pictures: { mul: 'rows', div: 'measuring' },
    opensWithPicture: true,
    drawing: true,
  }),
  pageDef({
    id: 'c2p4',
    chapter: 2,
    kind: 'fact',
    theme: 'floating-market',
    own: [
      { type: 'div', pair: 'none' },
      { type: 'mul', pair: 'none' },
    ],
    newFacts: true,
  }),
  pageDef({
    id: 'c2boss',
    chapter: 2,
    kind: 'boss',
    theme: 'kapitein-plons',
    script: [
      { r: 'fact', op: 'div' },
      { r: 'fact', op: 'div' },
      { r: 'fact', op: 'mul' },
      { r: 'fact', op: 'div' },
      { r: 'fact', op: 'div' },
      { r: 'fact', op: 'mul' },
      { r: 'fact', op: 'div' },
      { r: 'fact', op: 'div' },
      { r: 'fact', op: 'mul' },
      { r: 'fact', op: 'div' },
    ],
    timeStop: false,
  }),
];

/** 3. The Cheese Mountains: tens and hundreds through the small sum, split multiplication, Stip's ladder. */
const cheeseMountains: PageDef[] = [
  pageDef({
    id: 'c3p1',
    chapter: 3,
    kind: 'fact',
    theme: 'cheese-market',
    own: [
      { type: 'tens', op: 'mul', zeros: 1, examples: [tensMulId(4, 30)] },
      { type: 'tens', op: 'mul', zeros: 2, examples: [tensMulId(3, 700)] },
    ],
    ceiling: { support: 'half', small: 1, big: 1 },
    drawing: true,
    examples: [tensMulId(4, 30), tensMulId(3, 700)],
  }),
  pageDef({
    id: 'c3p2',
    chapter: 3,
    kind: 'fact',
    theme: 'cable-car',
    own: [
      { type: 'tens', op: 'div', zeros: 1, examples: [tensDivId(120, 4)] },
      { type: 'tens', op: 'div', zeros: 2, examples: [tensDivId(800, 4), tensDivId(4500, 9)] },
    ],
    ceiling: { support: 'half', small: 1, big: 1 },
    drawing: true,
    examples: [tensDivId(120, 4), tensDivId(800, 4), tensDivId(4500, 9)],
  }),
  pageDef({
    id: 'c3p3',
    chapter: 3,
    kind: 'fact',
    theme: 'cheese-cave',
    own: [
      { type: 'splitMul', range: 'teens', examples: [splitMulId(6, 14)] },
      { type: 'splitMul', range: 'any', examples: [splitMulId(4, 67)] },
    ],
    examples: [splitMulId(6, 14), splitMulId(4, 67)],
  }),
  pageDef({
    id: 'c3p4',
    chapter: 3,
    kind: 'fact',
    theme: 'summit',
    own: [
      { type: 'ladder', hundreds: true, max: 2 },
      { type: 'tens', op: 'mul', zeros: 1, examples: [] },
      { type: 'tens', op: 'div', zeros: 1, examples: [] },
      { type: 'tens', op: 'mul', zeros: 2, examples: [] },
      { type: 'tens', op: 'div', zeros: 2, examples: [] },
    ],
    drawing: true,
    examples: ['ld:4:h'],
  }),
  pageDef({
    id: 'c3boss',
    chapter: 3,
    kind: 'boss',
    theme: 'kaasbaas',
    script: [
      { r: 'tens', op: 'mul', zeros: 1 },
      { r: 'tens', op: 'div', zeros: 1 },
      { r: 'tens', op: 'mul', zeros: 2 },
      { r: 'splitMul', range: 'teens' },
      { r: 'tens', op: 'div', zeros: 2 },
      { r: 'tens', op: 'mul', zeros: 1 },
      { r: 'tens', op: 'div', zeros: 1 },
      { r: 'splitMul', range: 'any' },
      { r: 'tens', op: 'mul', zeros: 2 },
      { r: 'tens', op: 'div', zeros: 2 },
    ],
    timeStop: false,
  }),
];

/** 4. The Tulip Fields: small splits, three divisions a page, the method levels 1 to 4. */
const tulipFields: PageDef[] = [
  pageDef({
    id: 'c4p1',
    chapter: 4,
    kind: 'cutshare',
    theme: 'tulips-guided',
    divisions: [
      { kind: 'small', item: splitId(52, 4) },
      { kind: 'small', item: splitId(65, 5) },
      { kind: 'small', item: splitId(72, 6) },
    ],
    ceiling: { support: 'bare', small: 1, big: 1 },
    drawing: true,
    examples: [splitId(52, 4), splitId(65, 5), splitId(72, 6)],
  }),
  pageDef({
    id: 'c4p2',
    chapter: 4,
    kind: 'cutshare',
    theme: 'tulips-own-cut',
    divisions: [
      { kind: 'small', item: splitId(104, 8) },
      { kind: 'small', item: splitId(168, 7) },
      { kind: 'small' },
    ],
    ceiling: { support: 'bare', small: 2, big: 1 },
    examples: [splitId(104, 8), splitId(168, 7)],
  }),
  pageDef({
    id: 'c4p3',
    chapter: 4,
    kind: 'cutshare',
    theme: 'tulips-own-subtraction',
    divisions: [{ kind: 'small' }, { kind: 'small' }, { kind: 'small' }],
    ceiling: { support: 'bare', small: 3, big: 1 },
    drawing: true,
  }),
  pageDef({
    id: 'c4p4',
    chapter: 4,
    kind: 'cutshare',
    theme: 'tulips-on-paper',
    divisions: [{ kind: 'small' }, { kind: 'small' }, { kind: 'small' }],
    ceiling: { support: 'bare', small: 4, big: 1 },
  }),
  pageDef({
    id: 'c4boss',
    chapter: 4,
    kind: 'boss',
    theme: 'mijn-en-dijn',
    script: repeat(4, { r: 'division', kind: 'small' }),
    timeStop: false,
  }),
];

/** 5. The Ink Castle: big splits, then three chunks, then the Evil Eraser himself: 936 : 4. */
const inkCastle: PageDef[] = [
  pageDef({
    id: 'c5p1',
    chapter: 5,
    kind: 'cutshare',
    theme: 'castle-gate',
    divisions: [
      { kind: 'big', item: splitId(156, 4) },
      { kind: 'big', item: splitId(252, 6) },
      { kind: 'big' },
    ],
    lastDivisionOptional: true,
    ceiling: { support: 'bare', small: 4, big: 1 },
    drawing: true,
    examples: [splitId(156, 4), splitId(252, 6)],
  }),
  pageDef({
    id: 'c5p2',
    chapter: 5,
    kind: 'cutshare',
    theme: 'castle-stairs',
    divisions: [
      { kind: 'big', item: splitId(276, 6) },
      { kind: 'big', item: splitId(584, 8) },
      { kind: 'big' },
    ],
    lastDivisionOptional: true,
    ceiling: { support: 'bare', small: 4, big: 2 },
    examples: [splitId(276, 6), splitId(584, 8)],
  }),
  pageDef({
    id: 'c5p3',
    chapter: 5,
    kind: 'cutshare',
    theme: 'ink-cellar',
    divisions: [{ kind: 'big' }, { kind: 'three', item: splitId(536, 4) }, { kind: 'big' }],
    lastDivisionOptional: true,
    ceiling: { support: 'bare', small: 4, big: 3 },
    examples: [splitId(536, 4)],
  }),
  pageDef({
    id: 'c5p4',
    chapter: 5,
    kind: 'cutshare',
    theme: 'throne-room',
    divisions: [{ kind: 'three' }, { kind: 'big' }, { kind: 'small' }],
    lastDivisionOptional: true,
    ceiling: { support: 'bare', small: 5, big: 4 },
  }),
  pageDef({
    id: 'c5boss',
    chapter: 5,
    kind: 'boss',
    theme: 'evil-eraser',
    script: [
      ...repeat(4, { r: 'fact', op: 'mul' }),
      ...repeat(3, { r: 'fact', op: 'div' }),
      { r: 'division', kind: 'three', item: splitId(936, 4), finale: true },
    ],
    timeStop: false,
    drawing: true,
    examples: [splitId(936, 4)],
  }),
];

/** One detour page per gate, built from the weakest items of the chapter's skill. */
const detours: PageDef[] = [
  pageDef({
    id: 'c1detour',
    chapter: 1,
    kind: 'detour',
    theme: 'shortcut-polder',
    own: [{ type: 'mul', pair: 'none' }],
    weakest: true,
    reviews: ['mul'],
  }),
  pageDef({
    id: 'c2detour',
    chapter: 2,
    kind: 'detour',
    theme: 'shortcut-canals',
    own: [{ type: 'div', pair: 'none' }],
    weakest: true,
  }),
  pageDef({
    id: 'c3detour',
    chapter: 3,
    kind: 'detour',
    theme: 'shortcut-cheese',
    own: [
      { type: 'tens', op: 'mul', zeros: 1, examples: [] },
      { type: 'tens', op: 'div', zeros: 1, examples: [] },
      { type: 'tens', op: 'mul', zeros: 2, examples: [] },
      { type: 'tens', op: 'div', zeros: 2, examples: [] },
    ],
  }),
  pageDef({
    id: 'c4detour',
    chapter: 4,
    kind: 'detour',
    theme: 'shortcut-tulips',
    divisions: [{ kind: 'small' }, { kind: 'small' }, { kind: 'small' }],
    ceiling: { support: 'bare', small: 2, big: 1 },
  }),
];

/** 6. The Leftovers: remainders, from 26 : 4 = 6 rest 2 up to 826 : 9 = 91 rest 7. */
const leftovers: PageDef[] = [
  pageDef({
    id: 'c6p1',
    chapter: 6,
    kind: 'cutshare',
    theme: 'leftovers-jar',
    divisions: [
      { kind: 'remFact', item: remId(26, 4) },
      ...Array.from({ length: 5 }, () => ({ kind: 'remFact' as const })),
    ],
    examples: [remId(26, 4)],
  }),
  pageDef({
    id: 'c6p2',
    chapter: 6,
    kind: 'cutshare',
    theme: 'leftovers-small',
    divisions: [{ kind: 'remSmall', item: remId(58, 4) }, { kind: 'remSmall' }, { kind: 'remSmall' }],
    examples: [remId(58, 4)],
  }),
  pageDef({
    id: 'c6p3',
    chapter: 6,
    kind: 'cutshare',
    theme: 'leftovers-big',
    divisions: [{ kind: 'remBig', item: remId(158, 4) }, { kind: 'remBig' }, { kind: 'remBig' }],
    lastDivisionOptional: true,
    examples: [remId(158, 4)],
  }),
  pageDef({
    id: 'c6p4',
    chapter: 6,
    kind: 'cutshare',
    theme: 'leftovers-mixed',
    divisions: [{ kind: 'remSmall' }, { kind: 'remBig', item: remId(826, 9) }, { kind: 'remBig' }],
    lastDivisionOptional: true,
    examples: [remId(826, 9)],
  }),
];

export const PAGES: readonly PageDef[] = [
  prologue,
  ...polder,
  ...canals,
  ...cheeseMountains,
  ...tulipFields,
  ...inkCastle,
  ...detours,
  ...leftovers,
];

/** Every page of the story and of chapter 6, by id. */
export const CURRICULUM: Readonly<Record<string, PageDef>> = Object.fromEntries(PAGES.map((p) => [p.id, p]));

/** The page with this id. Throws on an id that is not in the curriculum. */
export function pageById(id: string): PageDef {
  const page = CURRICULUM[id];
  if (!page) throw new Error(`No such page: ${id}`);
  return page;
}
