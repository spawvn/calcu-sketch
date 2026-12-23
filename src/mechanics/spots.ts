/**
 * Where a cow's spots lie. Every spot keeps to its own patch of the cow, so the spots of one cow can still be
 * counted and no two touch. Inside its patch a spot lies a little off the middle and is turned its own way:
 * a cow is not a sheet of squared paper.
 */
import { createRng } from '../core/rng';

export interface SpotPlace {
  /** How far off the middle of its patch it lies, in patches. */
  dx: number;
  dy: number;
  /** How it is turned about its own middle, in radians. */
  turn: number;
}

/** A spot's longest side, in patches. */
export const SPOT_SIZE = 0.72;
/** The furthest a spot lies off the middle of its patch, in patches: two that lean towards each other keep a gap. */
export const SPOT_DRIFT = 0.1;

/**
 * A place for every spot of `cows` cows with `perCow` spots each, cow after cow. The same sum always gives the
 * same cows, so a page looks the same after the iPad is turned or the game is opened again.
 */
export function spotPlaces(cows: number, perCow: number): SpotPlace[] {
  const rng = createRng(`spots:${cows}:${perCow}`);
  const places: SpotPlace[] = [];
  for (let i = 0; i < cows * perCow; i++) {
    // anywhere in a small circle round the middle, evenly spread over it
    const way = rng.range(0, Math.PI * 2);
    const far = SPOT_DRIFT * Math.sqrt(rng.next());
    places.push({ dx: Math.cos(way) * far, dy: Math.sin(way) * far, turn: rng.range(0, Math.PI * 2) });
  }
  return places;
}
