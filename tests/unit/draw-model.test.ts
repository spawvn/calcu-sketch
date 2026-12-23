import { describe, expect, it } from 'vitest';
import {
  addMark,
  bounds,
  canRedo,
  canUndo,
  clear,
  isBlank,
  isEmpty,
  mainColour,
  newDrawing,
  redo,
  type StrokeMark,
  sanitizeDrawing,
  undo,
  visibleMarks,
} from '../../src/draw/model';

const stroke = (x: number, y: number, tool: StrokeMark['tool'] = 'pen'): StrokeMark => ({
  k: 's',
  tool,
  c: 3,
  w: 10,
  p: [x, y, 0.5, x + 50, y + 20, 0.6],
});

describe('drawing model', () => {
  it('starts empty and counts changes', () => {
    const d = newDrawing('free-1', 'free', 100);
    expect(isEmpty(d)).toBe(true);
    expect(bounds(d)).toBeNull();
    addMark(d, stroke(10, 10), 200);
    expect(isEmpty(d)).toBe(false);
    expect(d.rev).toBe(1);
    expect(d.updated).toBe(200);
  });

  it('undo and redo walk the marks; a new mark forgets what was undone', () => {
    const d = newDrawing('free-1', 'free', 0);
    addMark(d, stroke(10, 10), 1);
    addMark(d, stroke(100, 100), 2);
    expect(undo(d, 3)).toBe(true);
    expect(visibleMarks(d).length).toBe(1);
    expect(canRedo(d)).toBe(true);
    expect(redo(d, 4)).toBe(true);
    expect(visibleMarks(d).length).toBe(2);
    undo(d, 5);
    addMark(d, stroke(300, 300), 6);
    expect(canRedo(d)).toBe(false);
    expect(visibleMarks(d).length).toBe(2);
  });

  it('clear wipes the page and one undo brings everything back', () => {
    const d = newDrawing('free-1', 'free', 0);
    addMark(d, stroke(10, 10), 1);
    addMark(d, { k: 'e', x: 40, y: 40, r: 20 }, 2);
    expect(clear(d, 3)).toBe(true);
    expect(isEmpty(d)).toBe(true);
    expect(clear(d, 4)).toBe(false);
    expect(canUndo(d)).toBe(true);
    undo(d, 5);
    expect(visibleMarks(d).length).toBe(2);
  });

  it('an eraser stroke alone does not make a picture', () => {
    const d = newDrawing('free-1', 'free', 0);
    addMark(d, stroke(10, 10, 'eraser'), 1);
    expect(isEmpty(d)).toBe(true);
    expect(bounds(d)).toBeNull();
  });

  it('bounds cover strokes with their width, and eyes', () => {
    const d = newDrawing('hero', 'hero', 0);
    addMark(d, stroke(100, 100), 1);
    addMark(d, { k: 'e', x: 300, y: 50, r: 30 }, 2);
    expect(bounds(d)).toEqual({ x: 95, y: 20, w: 235, h: 105 });
  });

  it('repairs what it can in a drawing read from a file and refuses the rest', () => {
    expect(sanitizeDrawing(null)).toBeNull();
    expect(sanitizeDrawing({ id: 5, marks: [] })).toBeNull();
    const d = sanitizeDrawing({
      id: 'free-2',
      kind: 'nonsense',
      move: 'fly',
      marks: [
        { k: 's', tool: 'pen', c: 99, w: -4, p: [1, 2, 0.5, 3, 4, 0.5, 9] },
        { k: 's', tool: 'laser', c: 1, w: 5, p: [1, 2, 0.5] },
        { k: 'e', x: 1, y: 2, r: 0.1 },
        { k: 'c' },
        'junk',
      ],
    });
    expect(d).not.toBeNull();
    expect(d?.kind).toBe('free');
    expect(d?.move).toBe('hop');
    expect(d?.marks.length).toBe(3);
    const s = d?.marks[0] as StrokeMark;
    expect(s.c).toBe(15);
    expect(s.w).toBe(9);
    expect(s.p.length).toBe(6);
  });
});

describe('the colour a drawing is mostly made of', () => {
  const line = (c: number, w: number, len: number, tool: StrokeMark['tool'] = 'pen'): StrokeMark => ({
    k: 's',
    tool,
    c,
    w,
    p: [0, 0, 0.5, len, 0, 0.5],
  });

  it('is the colour that covers the most paper, not the one with the most lines', () => {
    const d = newDrawing('monster-1', 'monster', 0);
    expect(mainColour(d)).toBeNull();
    // three thin black lines, and one fat stroke of orange
    for (let i = 0; i < 3; i++) addMark(d, line(0, 5, 200), 1);
    addMark(d, line(4, 36, 300, 'marker'), 2);
    expect(mainColour(d)).toBe(4);
  });

  it('does not count the eraser, an eye, or what was wiped away', () => {
    const d = newDrawing('monster-1', 'monster', 0);
    addMark(d, line(11, 54, 900, 'marker'), 1);
    clear(d, 2);
    addMark(d, line(3, 9, 100), 3);
    addMark(d, line(9, 64, 900, 'eraser'), 4);
    addMark(d, { k: 'e', x: 50, y: 50, r: 20 }, 5);
    expect(mainColour(d)).toBe(3);
    // a single dot is a colour too
    const dot = newDrawing('monster-2', 'monster', 0);
    addMark(dot, { k: 's', tool: 'pen', c: 7, w: 9, p: [10, 10, 0.5] }, 1);
    expect(mainColour(dot)).toBe(7);
  });
});

describe('what the review of the save format asked for', () => {
  it('a stroke with one bad number loses that point, and no point after it is shifted', () => {
    const d = sanitizeDrawing({
      id: 'x',
      marks: [{ k: 's', tool: 'pen', c: 0, w: 9, p: [10, 20, 0.5, null, 40, 0.5, 50, 60, 0.5] }],
    });
    expect(d?.marks).toEqual([{ k: 's', tool: 'pen', c: 0, w: 9, p: [10, 20, 0.5, 50, 60, 0.5] }]);
  });

  it('a page cleared or undone to white is empty but not blank: its lines can still come back', () => {
    const d = newDrawing('free-1', 'free', 1);
    expect(isBlank(d)).toBe(true);
    addMark(d, { k: 's', tool: 'pen', c: 0, w: 9, p: [1, 1, 0.5, 9, 9, 0.5] }, 2);
    undo(d, 3);
    expect(isEmpty(d)).toBe(true);
    expect(isBlank(d)).toBe(false);
  });
});
