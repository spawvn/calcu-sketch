/**
 * Where the sketchbook page and the numpad panel sit in a window of any size.
 * Pure arithmetic, so it can be tested at every tablet size without a browser.
 *
 * Every scene is authored on a logical page of PAGE_W × PAGE_H units. The page is close to square,
 * which is what lets one page shape fit a landscape window (panel beside it) and a portrait window
 * (strip under it) at nearly the same scale.
 */
export const PAGE_W = 1000;
export const PAGE_H = 1024;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface LayoutOptions {
  /** Puts the panel on the left in landscape, away from a left hand that is drawing. */
  leftHanded?: boolean;
  /** Areas the system draws over (status bar, home indicator), in points. */
  insets?: Partial<Insets>;
}

export interface Layout {
  width: number;
  height: number;
  orientation: 'landscape' | 'portrait';
  /** The sketchbook page, in points. Always PAGE_W : PAGE_H. */
  page: Rect;
  /** Points per page unit. */
  scale: number;
  /** The whole panel (landscape) or strip (portrait). */
  panel: Rect;
  /** Inside the panel: Stip and what he says. */
  bubble: Rect;
  /** Inside the panel: the sum, the written working. */
  work: Rect;
  /** Inside the panel: the numpad, 3 columns by 4 rows. */
  numpad: Rect;
  keyW: number;
  keyH: number;
  keyGap: number;
}

/** How far the spiral binding sticks out to the left of the page, in page units. */
export const BINDING_OUT = 30;

const MIN_PANEL_W = 300;
const MIN_STRIP_H = 306;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

interface Candidate {
  orientation: 'landscape' | 'portrait';
  page: Rect;
  panel: Rect;
  scale: number;
}

function landscape(
  W: number,
  H: number,
  m: number,
  top: number,
  bottom: number,
  leftHanded: boolean,
): Candidate {
  const availH = H - top - bottom;
  let pageH = availH;
  let pageW = (pageH * PAGE_W) / PAGE_H;
  const binding = () => (pageW / PAGE_W) * BINDING_OUT + 4;
  // The page keeps its shape; if the panel would get too narrow, the page shrinks instead.
  const room = (w: number) => W - w - (w / PAGE_W) * BINDING_OUT - 4 - 3 * m;
  if (room(pageW) < MIN_PANEL_W) {
    pageW = (W - 4 - 3 * m - MIN_PANEL_W) / (1 + BINDING_OUT / PAGE_W);
    pageH = (pageW * PAGE_H) / PAGE_W;
  }
  const panelW = Math.min(room(pageW), 420);
  const used = m + binding() + pageW + m + panelW + m;
  const slack = Math.max(0, W - used) / 2;
  const pageY = top + (availH - pageH) / 2;
  const scale = pageW / PAGE_W;
  if (leftHanded) {
    const panelX = slack + m;
    const pageX = panelX + panelW + m + binding();
    return {
      orientation: 'landscape',
      page: { x: pageX, y: pageY, w: pageW, h: pageH },
      panel: { x: panelX, y: top, w: panelW, h: availH },
      scale,
    };
  }
  const pageX = slack + m + binding();
  return {
    orientation: 'landscape',
    page: { x: pageX, y: pageY, w: pageW, h: pageH },
    panel: { x: pageX + pageW + m, y: top, w: panelW, h: availH },
    scale,
  };
}

function portrait(W: number, H: number, m: number, top: number, bottom: number): Candidate {
  const lead = (w: number) => (w / PAGE_W) * BINDING_OUT + 4;
  let pageW = (W - 2 * m - 4) / (1 + BINDING_OUT / PAGE_W);
  let pageH = (pageW * PAGE_H) / PAGE_W;
  const availH = H - top - bottom;
  if (availH - pageH - m < MIN_STRIP_H) {
    pageH = availH - m - MIN_STRIP_H;
    pageW = (pageH * PAGE_W) / PAGE_H;
  }
  const stripH = Math.min(availH - pageH - m, 420);
  const usedH = pageH + m + stripH;
  const y0 = top + Math.max(0, availH - usedH) / 2;
  const usedW = lead(pageW) + pageW;
  const pageX = (W - usedW) / 2 + lead(pageW);
  const stripW = Math.min(W - 2 * m, 900);
  return {
    orientation: 'portrait',
    page: { x: pageX, y: y0, w: pageW, h: pageH },
    panel: { x: (W - stripW) / 2, y: y0 + pageH + m, w: stripW, h: stripH },
    scale: pageW / PAGE_W,
  };
}

export function computeLayout(width: number, height: number, options: LayoutOptions = {}): Layout {
  const W = Math.max(320, width);
  const H = Math.max(320, height);
  const insets: Insets = { top: 0, right: 0, bottom: 0, left: 0, ...options.insets };
  const m = clamp(Math.min(W, H) * 0.02, 8, 18);
  // The very top of an installed web app can be covered by the status bar: nothing important goes there.
  const top = Math.max(m, insets.top + 6);
  const bottom = Math.max(m, insets.bottom + 4);

  const a = landscape(W, H, m, top, bottom, options.leftHanded ?? false);
  const b = portrait(W, H, m, top, bottom);
  // Whichever arrangement gives the bigger page wins. Ties go to the window's own shape.
  const pick = Math.abs(a.scale - b.scale) < 0.004 ? (W >= H ? a : b) : a.scale > b.scale ? a : b;
  const { page, panel, scale, orientation } = pick;

  const gap = clamp(Math.min(panel.w, panel.h) * 0.03, 6, 12);
  let bubble: Rect;
  let work: Rect;
  let numpad: Rect;
  if (orientation === 'landscape') {
    const bubbleH = clamp(panel.h * 0.2, 110, 170);
    const numpadH = clamp(panel.h * 0.47, 4 * 64 + 3 * gap, 4 * 96 + 3 * gap);
    bubble = { x: panel.x, y: panel.y, w: panel.w, h: bubbleH };
    numpad = { x: panel.x, y: panel.y + panel.h - numpadH, w: panel.w, h: numpadH };
    work = {
      x: panel.x,
      y: bubble.y + bubbleH + gap,
      w: panel.w,
      h: numpad.y - gap - (bubble.y + bubbleH + gap),
    };
  } else {
    const numpadW = clamp(panel.w * 0.38, 3 * 64 + 2 * gap, 3 * 110 + 2 * gap);
    numpad = { x: panel.x + panel.w - numpadW, y: panel.y, w: numpadW, h: panel.h };
    const leftW = panel.w - numpadW - gap;
    const bubbleH = clamp(panel.h * 0.36, 96, 140);
    bubble = { x: panel.x, y: panel.y, w: leftW, h: bubbleH };
    work = { x: panel.x, y: panel.y + bubbleH + gap, w: leftW, h: panel.h - bubbleH - gap };
  }
  const keyW = (numpad.w - 2 * gap) / 3;
  const keyH = (numpad.h - 3 * gap) / 4;

  return {
    width: W,
    height: H,
    orientation,
    page,
    scale,
    panel,
    bubble,
    work,
    numpad,
    keyW,
    keyH,
    keyGap: gap,
  };
}

/** Page units to points. */
export function pageToScreen(layout: Layout, x: number, y: number): [number, number] {
  return [layout.page.x + x * layout.scale, layout.page.y + y * layout.scale];
}

/** Points to page units. */
export function screenToPage(layout: Layout, x: number, y: number): [number, number] {
  return [(x - layout.page.x) / layout.scale, (y - layout.page.y) / layout.scale];
}
