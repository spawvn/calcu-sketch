import { describe, expect, it } from 'vitest';
import {
  BINDING_OUT,
  computeLayout,
  PAGE_H,
  PAGE_W,
  pageToScreen,
  type Rect,
  screenToPage,
} from '../../src/core/layout';

const inside = (r: Rect, W: number, H: number) =>
  r.x >= -0.01 && r.y >= -0.01 && r.x + r.w <= W + 0.01 && r.y + r.h <= H + 0.01;
const overlap = (a: Rect, b: Rect) =>
  a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01;

/** Tablet windows in points: the target iPad first, then the smallest and largest iPads, then odd windows. */
const SIZES: [string, number, number][] = [
  ['iPad (A16) landscape', 1180, 820],
  ['iPad (A16) portrait', 820, 1180],
  ['iPad mini landscape', 1133, 744],
  ['iPad mini portrait', 744, 1133],
  ['old iPad landscape', 1024, 768],
  ['old iPad portrait', 768, 1024],
  ['iPad Pro 13 landscape', 1376, 1032],
  ['iPad Pro 13 portrait', 1032, 1376],
  ['Android tablet landscape', 1280, 800],
  ['Android tablet portrait', 800, 1280],
  ['a square-ish window', 900, 880],
  ['a narrow window', 700, 900],
  ['a wide short window', 1366, 700],
];

describe('layout', () => {
  for (const [name, W, H] of SIZES) {
    for (const leftHanded of [false, true]) {
      for (const top of [0, 24]) {
        it(`fits ${name} (${W} × ${H})${leftHanded ? ', left-handed' : ''}${top ? ', status bar' : ''}`, () => {
          const l = computeLayout(W, H, { leftHanded, insets: { top } });
          expect(inside(l.page, W, H)).toBe(true);
          expect(inside(l.panel, W, H)).toBe(true);
          expect(overlap(l.page, l.panel)).toBe(false);
          for (const r of [l.bubble, l.work, l.numpad]) {
            expect(inside(r, W, H)).toBe(true);
            expect(r.w).toBeGreaterThan(40);
            expect(r.h).toBeGreaterThan(40);
          }
          expect(overlap(l.bubble, l.numpad)).toBe(false);
          expect(overlap(l.work, l.numpad)).toBe(false);
          expect(overlap(l.bubble, l.work)).toBe(false);
          // the page keeps its shape
          expect(l.page.w / l.page.h).toBeCloseTo(PAGE_W / PAGE_H, 5);
          expect(l.scale).toBeCloseTo(l.page.w / PAGE_W, 8);
          // room for the spiral binding to the left of the page
          expect(l.page.x).toBeGreaterThanOrEqual(BINDING_OUT * l.scale);
          // nothing under the status bar
          expect(l.page.y).toBeGreaterThanOrEqual(top);
          expect(l.panel.y).toBeGreaterThanOrEqual(top);
        });
      }
    }
  }

  it('gives the target iPad a page of about 745 points beside a panel of about 350 (landscape)', () => {
    const l = computeLayout(1180, 820, { insets: { top: 24 } });
    expect(l.orientation).toBe('landscape');
    expect(l.page.w).toBeGreaterThan(735);
    expect(l.page.w).toBeLessThan(775);
    expect(l.panel.w).toBeGreaterThan(330);
  });

  it('gives the target iPad a page of about 760 points above a strip of about 340 (portrait)', () => {
    const l = computeLayout(820, 1180, { insets: { top: 24 } });
    expect(l.orientation).toBe('portrait');
    expect(l.page.w).toBeGreaterThan(745);
    expect(l.panel.h).toBeGreaterThan(306);
  });

  it('never makes a numpad key smaller than 64 points on a tablet', () => {
    for (const [, W, H] of SIZES.slice(0, 10)) {
      for (const top of [0, 24]) {
        const l = computeLayout(W, H, { insets: { top } });
        expect(l.keyW).toBeGreaterThanOrEqual(64);
        expect(l.keyH).toBeGreaterThanOrEqual(64);
      }
    }
  });

  it('puts the panel on the left for a left-handed player', () => {
    const r = computeLayout(1180, 820);
    const l = computeLayout(1180, 820, { leftHanded: true });
    expect(r.panel.x).toBeGreaterThan(r.page.x);
    expect(l.panel.x).toBeLessThan(l.page.x);
  });

  it('converts between page units and points both ways', () => {
    const l = computeLayout(1180, 820);
    const [sx, sy] = pageToScreen(l, 250, 600);
    const [px, py] = screenToPage(l, sx, sy);
    expect(px).toBeCloseTo(250, 6);
    expect(py).toBeCloseTo(600, 6);
  });
});
