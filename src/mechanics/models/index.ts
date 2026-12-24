/** Which painter draws which picture. */
import type { Model } from '../../core/skills/types';
import { paintBlocks } from './blocks';
import { paintChart } from './chart';
import { paintClock } from './clock';
import { paintDigits } from './digits';
import { paintGrid } from './grid';
import type { Painter } from './kit';
import { paintLine } from './line';
import { paintPlace } from './place';
import { paintStairs } from './stairs';
import { paintStrip } from './strip';
import { paintTable } from './table';
import { paintTree } from './tree';
import { paintWritten } from './written';

type Painters = { [K in Model['type']]: Painter<Extract<Model, { type: K }>> };

export const PAINTERS: Painters = {
  strip: paintStrip,
  table: paintTable,
  line: paintLine,
  place: paintPlace,
  written: paintWritten,
  grid: paintGrid,
  blocks: paintBlocks,
  chart: paintChart,
  clock: paintClock,
  stairs: paintStairs,
  tree: paintTree,
  digits: paintDigits,
};

/** The painter of a model. */
export function painterOf(model: Model): Painter<Model> {
  return PAINTERS[model.type] as Painter<Model>;
}
