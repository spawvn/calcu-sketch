/**
 * Where on a drawing something goes: the foot it stands on and the head a crown fits. Found from its lines, so that
 * it works for whatever the player drew.
 */
import { bounds, type Drawing, visibleMarks } from './model';

type Lines = Pick<Drawing, 'marks'>;

/** Every point of the lines that can be seen, without the eraser's. */
function points(d: Lines): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (const m of visibleMarks(d)) {
    if (m.k !== 's' || m.tool === 'eraser') continue;
    for (let i = 0; i + 2 < m.p.length; i += 3) out.push({ x: m.p[i] as number, y: m.p[i + 1] as number });
  }
  return out;
}

/** How far the foot of a drawing is from its middle, in the units it was drawn in: a flag stands on its pole. */
export function footOf(d: Lines): number {
  const box = bounds(d);
  if (!box) return 0;
  const low = points(d).filter((p) => p.y > box.y + box.h * 0.94);
  if (!low.length) return 0;
  const xs = low.map((p) => p.x);
  return (Math.min(...xs) + Math.max(...xs)) / 2 - (box.x + box.w / 2);
}

/** The top of a head: its middle, how high it is and how wide, in the units the drawing was made in. */
export function headOf(d: Lines): { x: number; y: number; w: number } | null {
  const box = bounds(d);
  const all = points(d);
  if (!box || !all.length) return null;
  const eyes = visibleMarks(d).flatMap((m) => (m.k === 'e' ? [m.x] : []));
  const top = all.filter((p) => p.y < box.y + box.h * 0.12);
  // the head is where the eyes are: what is highest may be an arm in the air, or a pencil
  const xs = eyes.length ? eyes : top.map((p) => p.x);
  const x = xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : box.x + box.w / 2;
  const near = all.filter((p) => Math.abs(p.x - x) < Math.max(30, box.w * 0.12));
  const y = near.length ? Math.min(...near.map((p) => p.y)) : box.y;
  // as wide as the lines just under the top, on the side where they are nearest: the other may have an arm there
  const side = (s: 1 | -1): number =>
    Math.max(
      0,
      ...all
        .filter(
          (p) => p.y >= y && p.y < y + box.h * 0.16 && (p.x - x) * s > 0 && Math.abs(p.x - x) < box.h * 0.3,
        )
        .map((p) => Math.abs(p.x - x)),
    );
  const [a, b] = [side(1), side(-1)];
  const half = Math.min(a, b) || Math.max(a, b);
  // whatever was drawn, the crown stays large enough to see and no wider than the whole
  const size = Math.max(box.w, box.h);
  return { x, y, w: Math.min(size * 0.6, Math.max(size * 0.2, half * 2)) };
}
