/** Which painter draws which picture. A picture without a painter yet shows its story alone. */
import type { Model } from '../../core/skills/types';
import type { Painter } from './kit';
import { paintStrip } from './strip';

type Painters = { [K in Model['type']]?: Painter<Extract<Model, { type: K }>> };

export const PAINTERS: Painters = {
  strip: paintStrip,
};

/** The painter of a model, or null while its kind of picture cannot be drawn. */
export function painterOf(model: Model): Painter<Model> | null {
  return (PAINTERS[model.type] as Painter<Model> | undefined) ?? null;
}
