import { describe, expect, it } from 'vitest';
import {
  addMark,
  bounds,
  canRedo,
  canUndo,
  clear,
  isEmpty,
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
