/** The Tulip Fields (chapter 4): long stripes of tulips up to the horizon, a mill, a shed. */
import { C, type Pt } from '../../engine/sketch';
import type { Art } from './scenery';

const HORIZON = 236;
const BLOOMS = [C.red, C.yellow, C.pink, C.orange, C.violet];

/** A row of tulips along a line, all of one colour. */
function row(art: Art, x0: number, x1: number, y: number, color: string, h = 46): void {
  for (let x = x0; x <= x1; x += 34 + art.sk.rnd(8))
    art.tulip(x, y + art.sk.rnd(6), h + art.sk.rnd(10), color);
}

/** Stripes of tulips behind one another, the far ones smaller. */
function field(art: Art, x0: number, x1: number, first = 0): void {
  for (let i = 0; i < 3; i++) {
    const y = HORIZON - 44 + i * 22;
    row(art, x0 + i * 12, x1, y, BLOOMS[(first + i) % BLOOMS.length] as string, 30 + i * 8);
  }
}

function shed(art: Art, x: number, w = 110): void {
  art.house(x, HORIZON - 4, w, 70, '#d9b08c', '#7a4a3a');
}

/** A post with a crossbar: where the scarecrow will stand. */
function post(art: Art, x: number): void {
  const pole: Pt[] = [
    [x - 5, HORIZON - 4],
    [x - 5, HORIZON - 124],
    [x + 5, HORIZON - 124],
    [x + 5, HORIZON - 4],
  ];
  art.shape(pole, { fill: '#8a5a34', gap: 5, w: 5, angle: 80, smooth: false });
  const bar: Pt[] = [
    [x - 46, HORIZON - 100],
    [x + 46, HORIZON - 100],
    [x + 46, HORIZON - 90],
    [x - 46, HORIZON - 90],
  ];
  art.shape(bar, { fill: '#8a5a34', gap: 5, w: 5, angle: 0, smooth: false });
}

function guided(art: Art): void {
  art.sky(HORIZON);
  art.cloud(150, 60, 0.6);
  art.sun(880, 64, 34);
  art.windmill(760, HORIZON - 4, 0.9);
  art.ground(HORIZON, C.green);
  field(art, 40, 620);
}

function ownCut(art: Art): void {
  art.sky(HORIZON);
  art.cloud(520, 70, 0.7);
  shed(art, 130);
  art.tree(880, HORIZON - 8, 120);
  art.ground(HORIZON, C.green);
  field(art, 250, 800, 1);
}

function ownSubtraction(art: Art): void {
  art.sky(HORIZON);
  art.cloud(200, 80, 0.6);
  art.cloud(820, 60, 0.5);
  post(art, 500);
  art.ground(HORIZON, C.green);
  field(art, 40, 400, 2);
  field(art, 600, 960, 3);
}

function onPaper(art: Art): void {
  art.sky(HORIZON);
  art.sun(120, 70, 36);
  art.windmill(240, HORIZON - 4, 0.8);
  shed(art, 860, 130);
  art.ground(HORIZON, C.green);
  field(art, 380, 760, 4);
}

/** Mijn & Dijn's corner: one field with a fence down the middle of it. */
function twins(art: Art): void {
  art.sky(HORIZON);
  art.cloud(130, 64, 0.6);
  art.cloud(870, 80, 0.6);
  art.ground(HORIZON, C.green);
  field(art, 30, 250, 0);
  field(art, 760, 970, 1);
  for (let y = 320; y < 1000; y += 150) {
    const plank: Pt[] = [
      [492, y],
      [508, y],
      [508, y + 96],
      [492, y + 96],
    ];
    art.shape(plank, { fill: '#c9a27a', gap: 6, w: 5, angle: 80, smooth: false });
  }
}

function detour(art: Art): void {
  art.sky(HORIZON);
  art.cloud(420, 70, 0.7);
  art.windmill(860, HORIZON - 4, 0.7);
  art.ground(HORIZON, C.green);
  field(art, 40, 700, 2);
  row(art, 60, 940, 980, C.red, 54);
}

export const TULIP_THEMES: Record<string, (art: Art) => void> = {
  'tulips-guided': guided,
  'tulips-own-cut': ownCut,
  'tulips-own-subtraction': ownSubtraction,
  'tulips-on-paper': onPaper,
  'mijn-en-dijn': twins,
  'shortcut-tulips': detour,
};
