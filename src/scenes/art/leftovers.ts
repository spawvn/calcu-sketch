/** The back of the sketchbook: Stip's shelf of jars (chapter 6), the daily page's desk, and the clubhouse. */
import { C, ellipsePts, type Pt } from '../../engine/sketch';
import type { Art } from './scenery';

const SHELF = 236;

const box = (x0: number, y0: number, x1: number, y1: number): Pt[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

/** A jar on the shelf: glass, a lid, and something in it. */
function jar(art: Art, x: number, w: number, h: number, inside: string, lid: string): void {
  art.shape(box(x - w / 2, SHELF - h, x + w / 2, SHELF - 4), {
    fill: '#eaf6fb',
    gap: 9,
    w: 6,
    angle: 80,
    smooth: true,
  });
  art.shape(box(x - w / 2 + 6, SHELF - h * 0.55, x + w / 2 - 6, SHELF - 8), {
    fill: inside,
    gap: 6,
    w: 6,
    angle: 20,
    smooth: true,
    thin: true,
  });
  art.shape(box(x - w / 2 - 5, SHELF - h - 14, x + w / 2 + 5, SHELF - h), {
    fill: lid,
    gap: 5,
    w: 5,
    angle: 0,
    smooth: false,
  });
}

/** Stip's shelf: `n` jars in a row, each a little fuller than the one before. */
function shelf(n: number): (art: Art) => void {
  return (art) => {
    art.sky(SHELF, '#ffe2bd');
    const colours = [C.orange, C.pink, C.yellow, C.violet, C.blue, C.green];
    const step = 860 / Math.max(n, 3);
    for (let i = 0; i < n; i++) {
      const x = 500 - ((n - 1) * step) / 2 + i * step;
      jar(art, x, 84 + (i % 2) * 16, 110 + ((i * 37) % 50), colours[i % colours.length] as string, C.red);
    }
    art.shape(box(20, SHELF - 4, 980, SHELF + 12), {
      fill: '#a9744a',
      gap: 6,
      w: 6,
      angle: 0,
      smooth: false,
    });
    art.ground(SHELF + 12, '#ffd9a8');
  };
}

/** The daily page: a window with the sun in it, and a calendar on the wall. */
function daily(art: Art): void {
  art.sky(SHELF, '#ffd0e0');
  art.shape(box(120, 40, 380, 200), { fill: C.sky, gap: 9, w: 8, angle: 30, smooth: false });
  art.shape(ellipsePts(250, 120, 44, 44, 14), { fill: C.yellow, gap: 6, w: 6, angle: 60, smooth: true });
  art.shape(box(620, 50, 800, 200), { fill: C.white, gap: 9, w: 7, angle: 0, smooth: false });
  art.shape(box(620, 50, 800, 92), { fill: C.red, gap: 6, w: 6, angle: 0, smooth: false });
  art.ground(SHELF, '#ffe9f0');
}

/** The Creature Club: a clubhouse on a hill, bunting, and room to run about. */
function club(art: Art): void {
  art.sky(300, C.sky);
  art.cloud(180, 90, 0.8);
  art.cloud(760, 150, 0.6);
  art.shape(box(400, 170, 600, 300), { fill: C.yellow, gap: 9, w: 8, angle: 70, smooth: false });
  art.shape(
    [
      [380, 170],
      [500, 80],
      [620, 170],
    ],
    { fill: C.red, gap: 8, w: 8, angle: 30, smooth: false },
  );
  art.shape(box(476, 230, 524, 300), { fill: C.violet, gap: 6, w: 6, angle: 90, smooth: false });
  for (let i = 0; i < 7; i++) {
    const x = 120 + i * 40;
    art.shape(
      [
        [x, 196 + i * 2],
        [x + 30, 198 + i * 2],
        [x + 15, 226 + i * 2],
      ],
      {
        fill: [C.red, C.yellow, C.blue, C.green][i % 4] as string,
        gap: 5,
        w: 5,
        angle: 45,
        smooth: false,
        thin: true,
      },
    );
  }
  art.ground(300, C.green);
  art.tufts(26, { x: 40, y: 340, w: 920, h: 650 });
}

/**
 * The Monster Workshop: a workbench with three pots of jam for the cakes, small, big and giant, and a plan on
 * the wall. The middle of the bench is left free: the monster stands there.
 */
function workshop(art: Art): void {
  art.sky(SHELF, '#e6def4');
  // the plan on the wall: a cake, and where to cut it
  art.shape(box(700, 36, 900, 186), { fill: C.white, gap: 9, w: 7, angle: 10, smooth: false });
  art.shape(box(736, 110, 864, 150), { fill: '#f7dfa9', gap: 6, w: 6, angle: 0, smooth: false });
  art.shape(box(736, 78, 864, 112), { fill: C.pink, gap: 6, w: 6, angle: 40, smooth: false });
  const plan = art.prop();
  plan.strokes.push({ d: art.sk.seg([790, 58], [792, 168], 0.8, 0), color: C.red, w: 5 });
  jar(art, 96, 48, 78, '#d9475b', C.ink);
  jar(art, 180, 66, 112, '#d9475b', C.ink);
  jar(art, 290, 92, 156, '#d9475b', C.ink);
  art.shape(box(20, SHELF - 4, 980, SHELF + 12), {
    fill: '#a9744a',
    gap: 6,
    w: 6,
    angle: 0,
    smooth: false,
  });
  art.ground(SHELF + 12, '#f3ecda');
}

/** The Ink Tower: only the sky, down the whole page. The tower itself moves, and is drawn by its scene. */
function inkTower(art: Art): void {
  art.sky(1034, C.sky);
}

export const BACK_THEMES: Record<string, (art: Art) => void> = {
  'leftovers-jar': shelf(1),
  'leftovers-small': shelf(2),
  'leftovers-big': shelf(4),
  'leftovers-mixed': shelf(6),
  daily,
  club,
  workshop,
  'ink-tower': inkTower,
};
