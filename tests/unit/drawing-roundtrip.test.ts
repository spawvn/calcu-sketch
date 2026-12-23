/**
 * Every drawing the studio can make comes back from a backup file as it went in. The sanitizer that guards
 * imports repairs what is broken; it must never change what is whole.
 */
import { describe, expect, it } from 'vitest';
import { PAGE_DRAWINGS } from '../../src/app/flow';
import { type RawSample, StrokeCapture } from '../../src/draw/capture';
import { doodleFor } from '../../src/draw/doodles';
import {
  addMark,
  clear,
  type Drawing,
  type DrawingKind,
  MOVES,
  newDrawing,
  PALETTE,
  redo,
  type StrokeMark,
  sanitizeDrawing,
  TOOL_SIZES,
  type Tool,
  undo,
} from '../../src/draw/model';

const KINDS: DrawingKind[] = ['hero', 'helper', 'prop', 'name', 'free', 'monster'];
const TOOLS: Tool[] = ['pen', 'marker', 'eraser'];

/** Through a file and back: what a backup does to a drawing. */
const roundTrip = (d: Drawing): Drawing | null => sanitizeDrawing(JSON.parse(JSON.stringify(d)));

/** A stroke as the studio's own capture makes it, from made-up samples. */
function captured(
  kind: 'pen' | 'touch' | 'mouse',
  tool: Tool,
  color: number,
  width: number,
  n: number,
): StrokeMark {
  const c = new StrokeCapture();
  const sample = (i: number): RawSample => ({
    x: 120 + i * 17.37 + Math.sin(i) * 9.1,
    y: 300 + Math.cos(i * 0.7) * 140.5,
    pressure: kind === 'pen' ? 0.15 + ((i * 37) % 80) / 100 : 0,
    t: 1000 + i * 16,
  });
  expect(c.down(1, kind, sample(0), tool, color, width)).toBe('started');
  for (let i = 1; i < n; i++) c.move(1, [sample(i)]);
  const mark = c.up(1, kind, sample(n));
  if (!mark) throw new Error('the capture made no stroke');
  return mark;
}

describe('a drawing through a backup and back', () => {
  it('keeps every tool, size and colour, made by pen, finger and mouse', () => {
    let made = 0;
    for (const input of ['pen', 'touch', 'mouse'] as const) {
      const d = newDrawing(`free-${input}`, 'free', 1000);
      for (const tool of TOOLS)
        for (const width of TOOL_SIZES[tool])
          for (let colour = 0; colour < PALETTE.length; colour += 3) {
            addMark(d, captured(input, tool, colour, width, 3 + ((colour + width) % 9)), 2000 + made);
            made++;
          }
      // a dot: one touch, no movement
      addMark(d, captured(input, 'pen', 0, TOOL_SIZES.pen[1], 1), 9000);
      expect(roundTrip(d)).toEqual(d);
    }
    expect(made).toBeGreaterThan(100);
  });

  it('keeps eyes of every size the studio allows, in every kind of drawing and every way of moving', () => {
    for (const kind of KINDS)
      for (const move of MOVES) {
        const d = newDrawing(`${kind}-${move}`, kind, 1000);
        d.move = move;
        addMark(d, captured('pen', 'pen', 3, TOOL_SIZES.pen[0], 12), 1100);
        for (const r of [14, 30, 77, 150]) addMark(d, { k: 'e', x: 200 + r, y: 400 - r, r }, 1200 + r);
        d.alive = kind !== 'name';
        expect(roundTrip(d)).toEqual(d);
      }
  });

  it('keeps what was undone, what was redone and a page that was wiped', () => {
    const d = newDrawing('free-undo', 'free', 1000);
    for (let i = 0; i < 6; i++)
      addMark(d, captured('touch', 'marker', i, TOOL_SIZES.marker[i % 3] as number, 8), 1100 + i);
    undo(d, 2000);
    undo(d, 2001);
    undo(d, 2002);
    redo(d, 2003);
    expect(d.redo.length).toBe(2);
    expect(roundTrip(d)).toEqual(d);
    clear(d, 3000);
    addMark(d, captured('pen', 'pen', 10, TOOL_SIZES.pen[2], 20), 3100);
    expect(d.redo.length).toBe(0);
    expect(roundTrip(d)).toEqual(d);
    undo(d, 3200);
    undo(d, 3201);
    expect(roundTrip(d)).toEqual(d);
  });

  it('keeps the built-in doodles the game draws when the player has not', () => {
    const ids = ['hero', 'helper', 'name', ...Object.values(PAGE_DRAWINGS).map((p) => p.id)];
    expect(ids.length).toBeGreaterThan(8);
    for (const id of ids) {
      const doodle = doodleFor(id);
      const d = newDrawing(id, id === 'hero' ? 'hero' : id === 'name' ? 'name' : 'prop', 1000);
      d.marks = doodle.marks;
      d.move = doodle.move;
      d.builtin = true;
      d.rev = doodle.marks.length;
      expect(d.marks.length, id).toBeGreaterThan(0);
      expect(roundTrip(d), id).toEqual(d);
    }
  });

  it('keeps an empty page, which is a drawing too', () => {
    const d = newDrawing('free-empty', 'free', 1234);
    expect(roundTrip(d)).toEqual(d);
  });
});
