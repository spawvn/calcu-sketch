/**
 * What a page is, as data: its theme, its own step, its ceiling, its plan. The pages of the story are written
 * out in src/content/curriculum.ts; the back pages build theirs on the spot (src/core/backpages.ts).
 */
import type { DivisionKind } from './generate';
import type { MethodLevel, Support } from './items';

export type PageKind =
  | 'prologue'
  /** A page of single sums and short problems: 6 to 18 actions. */
  | 'fact'
  /** A page of whole divisions with a few review facts. */
  | 'cutshare'
  | 'boss'
  | 'detour'
  | 'daily'
  /** Three sums that bring a drawing to life. */
  | 'mini'
  | 'workshop'
  /** The Ink Tower: one problem a floor, each a little harder, with no end of its own. */
  | 'tower'
  /** A page of a journey beyond the first story: exercises of one or two skills (src/core/skills). */
  | 'skills'
  /** The last page of a place: a mix of everything the place taught. */
  | 'test';

/** One strand of a page's own step. */
export type Strand =
  /**
   * Multiplication facts: new ones and the ones being learned. 'turn' asks each one both ways round;
   * 'anchor' builds a new fact from an anchor fact asked just before it (6 × 7 from 5 × 7).
   */
  | { type: 'mul'; pair: 'none' | 'turn' | 'anchor' }
  /** Division facts. 'family' stamps the multiplication first, then shares it both ways. */
  | { type: 'div'; pair: 'none' | 'family' }
  /** Tens (zeros 1) or hundreds (zeros 2) sums, the examples first. */
  | { type: 'tens'; op: 'mul' | 'div'; zeros: 1 | 2; examples: string[] }
  | { type: 'splitMul'; range: 'teens' | 'any'; examples: string[] }
  /** Filling in Stip's ladder for a divisor, at most `max` times a page. */
  | { type: 'ladder'; hundreds: boolean; max: number }
  /** Whole divisions among the sums of a mixed page (the daily page), at most `max` a page. */
  | { type: 'division'; kind: DivisionKind; max: number };

/** A skill on a page: asked from one level up to another, the player's own rung in between. */
export interface PageSkill {
  skill: string;
  /** The level the page starts at for a player who is not there yet. */
  from: number;
  /** The highest level the page asks. */
  to: number;
}

/** What a page of skills asks: its own step, and older skills that come back in between. */
export interface SkillPlan {
  own: PageSkill[];
  review: PageSkill[];
}

/** One planned place in a page. */
export type Slot =
  /** An easy win: a fact in box 3 or higher, or ×1, ×2, ×10. */
  | { r: 'easy' }
  /** A placement probe, asked bare. */
  | { r: 'probe' }
  /** The page's own step. */
  | { r: 'own' }
  /** A due review: box 0 and 1 first, oldest first, then the rest, lowest box first. */
  | { r: 'review' }
  /** A fact of one kind at the player's own level, the weakest that are known first. No new facts. */
  | { r: 'fact'; op: 'mul' | 'div' }
  | { r: 'tens'; op: 'mul' | 'div'; zeros: 1 | 2 }
  | { r: 'splitMul'; range: 'teens' | 'any' }
  /** A division. `finale` holds it back until it is the last thing on the page, and ends the page. */
  | { r: 'division'; kind: DivisionKind; item?: string; finale?: boolean }
  /** The prologue's first stamp: 2 × 3, row one stamped by hand. */
  | { r: 'firstStamp' }
  /** An exercise of a skill: the page's own step, a skill that comes back, or a gentle one to begin with. */
  | { r: 'skill'; role: 'own' | 'review' | 'easy'; at: number };

export interface PageDef {
  /** Stable id: `p0`, `c1p1` … `c1p4`, `c1boss`, `c1detour`, `c6p1`, `daily`, `mini` … */
  id: string;
  /** 0 for the prologue, 1 to 5 for the story, 6 for the Leftovers, 7 for the other back pages. */
  chapter: number;
  kind: PageKind;
  /** The scene, as a code for the screen: 'meadow', 'cows' … */
  theme: string;
  /** Counts as a page for due dates ("in the next page", "two pages on"). */
  counts: boolean;
  /** The page's own step. Strands take turns. */
  own: Strand[];
  /** The own step may bring in new facts. */
  newFacts: boolean;
  /** A detour: the own step is the weakest items of the skill, not the next ones. */
  weakest: boolean;
  /** The highest support and method levels the page may use. A boss sets these to the top: the player's own level. */
  ceiling: { support: Support; small: MethodLevel; big: MethodLevel };
  /** Which pictures the page uses for facts. */
  pictures: { mul: 'rows' | 'groups'; div: 'sharing' | 'measuring' };
  /** Placement probes asked on this page, up to (not including) this index of the probe order. */
  probes: { op: 'mul' | 'div'; untilTable: number } | null;
  /** The whole divisions of a Cut & Share page. */
  divisions: { kind: DivisionKind; item?: string }[];
  /** The last planned division is dropped when the page's estimate runs over its budget. */
  lastDivisionOptional: boolean;
  /**
   * The page is where a picture of division is met (sharing out, or filling boats). Its first sum is an easy
   * division shown with that picture, whatever the player already knows by heart.
   */
  opensWithPicture: boolean;
  /** A plan written out slot by slot (the prologue, the bosses, the mini page). Null: the builder plans. */
  script: Slot[] | null;
  /** Which kinds of fact may come back as reviews and easy wins. */
  reviews: ('mul' | 'div')[];
  /** The time stop applies. Bosses have none. */
  timeStop: boolean;
  /** The page opens with one quick drawing. */
  drawing: boolean;
  /** Example sums from the plan, for reference and for the story script. */
  examples: string[];
  /** A page of skills: what it asks. Null on every page of the first story. */
  skills: SkillPlan | null;
}

/** A page definition with everything unremarkable filled in. */
export function pageDef(
  part: Pick<PageDef, 'id' | 'chapter' | 'kind' | 'theme'> & Partial<PageDef>,
): PageDef {
  return {
    counts: true,
    own: [],
    newFacts: false,
    weakest: false,
    ceiling: { support: 'bare', small: 5, big: 5 },
    pictures: { mul: 'rows', div: 'sharing' },
    probes: null,
    divisions: [],
    lastDivisionOptional: false,
    opensWithPicture: false,
    script: null,
    reviews: ['mul', 'div'],
    timeStop: true,
    drawing: false,
    examples: [],
    skills: null,
    ...part,
  };
}

/** True for a page that plans whole divisions: the longer time stop applies. */
export const isCutShare = (page: PageDef): boolean =>
  page.divisions.length > 0 || (page.script?.some((slot) => slot.r === 'division') ?? false);
