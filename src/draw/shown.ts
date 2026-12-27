/**
 * How a drawing is shown when it stands on its own, away from the page it was made for.
 *
 * Nearly every drawing of the adventure is a whole thing: a boat, a fish, a key. A cow's spot is not. It is a
 * blot that says nothing without its cow, so in the Creature Club, in the parade at the end, on the page of
 * the race and on the wall of drawings it is shown on a cow, who wears it in a few places. The drawing itself
 * is not changed: the cow is only how it is shown.
 */
import { ctx2d, makeCanvas } from '../engine/paper';
import { C } from '../engine/sketch';
import { COW_SPOTS, cow } from './doodles';
import { FrameCache, Living } from './living';
import { type Drawing, newDrawing, visibleMarks } from './model';
import { headOf } from './places';
import { renderPicture } from './render';

/** The prompt a drawing answers, also for the stand-in the game drew itself. */
const promptOf = (d: Pick<Drawing, 'id'>): string => d.id.replace(/^builtin-/, '');

/** True for a drawing that is a part of something else and is shown on it: a cow's spot. */
export const isWorn = (d: Pick<Drawing, 'id'>): boolean => promptOf(d) === 'c1.spot';

/** How much bigger than its neighbours a drawing is shown, so that what is worn on it can still be made out. */
export const roomFor = (d: Pick<Drawing, 'id'>): number => (isWorn(d) ? 1.3 : 1);

function cowDrawing(): Drawing {
  const d = newDrawing('builtin-cow', 'prop', 0);
  const doodle = cow();
  d.marks = doodle.marks;
  d.move = doodle.move;
  d.builtin = true;
  return d;
}

/** A drawing brought to life as it is shown on its own: itself, or the cow that wears it. */
export function livingOf(d: Drawing, cache: FrameCache): Living {
  if (!isWorn(d)) return new Living(d, cache);
  const wearer = new Living(cowDrawing(), cache);
  // she moves the way her spot was told to move
  wearer.move = d.move;
  wearer.worn = COW_SPOTS.map((at) => {
    const spot = new Living(d, cache);
    spot.turn = at.turn;
    spot.held = true;
    spot.size = at.size;
    spot.x = at.x;
    // a drawing that lies flat is placed by the middle of the bottom of the square it fits in
    spot.y = at.y + at.size / 2;
    return spot;
  });
  return wearer;
}

/** Puts a crown on somebody's head, and returns it. It is worn from then on, whatever its owner does. */
export function crowned(who: Living, crown: Drawing, cache: FrameCache): Living {
  const it = new Living(crown, cache);
  const head = headOf(who.drawing);
  it.held = true;
  it.alive = true;
  if (head && it.box) {
    // as wide as the head and a little more, and sunk into the hair
    it.size = (head.w * 1.15 * Math.max(it.box.w, it.box.h)) / it.box.w;
    it.x = head.x;
    it.y = head.y + it.height * 0.22;
    who.worn = [...who.worn, it];
  }
  return it;
}

/** A still picture of a drawing as it is shown on its own, on paper: for the wall of drawings. */
export function pictureOf(d: Drawing, width: number, height: number): HTMLCanvasElement {
  if (!isWorn(d)) return renderPicture(visibleMarks(d), width, height, true);
  const out = makeCanvas(width, height);
  const ctx = ctx2d(out, true);
  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, width, height);
  const cache = new FrameCache();
  cache.pagePx = 1;
  const wearer = livingOf(d, cache);
  const b = wearer.box;
  if (b) {
    for (const l of [wearer, ...wearer.worn]) l.alive = false;
    const margin = Math.min(width, height) * 0.08;
    const scale = Math.min((width - margin * 2) / b.w, (height - margin * 2) / b.h, 4);
    wearer.size = Math.max(b.w, b.h) * scale;
    wearer.x = width / 2;
    wearer.y = (height + b.h * scale) / 2;
    // the spots are made many times smaller here: a thin line must not fall between the dots
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    wearer.draw(ctx, 1);
  }
  cache.clear();
  return out;
}
