/** The pictures behind the pages of the prologue and the Polder. Each is drawn twice by the page: grey, and in colour. */

import { createRng } from '../../core/rng';
import { C, type Pt, Sketcher } from '../../engine/sketch';
import { CANAL_THEMES } from './canals';
import { CASTLE_THEMES } from './castle';
import { CHEESE_THEMES } from './cheese';
import { BACK_THEMES } from './leftovers';
import { Art } from './scenery';
import { TULIP_THEMES } from './tulips';

const HZ = 236;

function tulips(art: Art, xs: number[], y: number): void {
  const colours = [C.red, C.pink, C.yellow, C.red, C.orange, C.pink];
  xs.forEach((x, i) => {
    art.tulip(
      x + art.sk.rs(6),
      y + art.sk.rs(14),
      40 + art.sk.rnd(10),
      colours[i % colours.length] as string,
    );
  });
}

function fence(art: Art, y: number, from = -10, to = 1010): void {
  const p = art.prop();
  for (let x = from + 20; x < to; x += 58) {
    p.strokes.push({ d: art.sk.seg([x, y - 34], [x + art.sk.rs(2), y + 4], 0.6, 1), color: C.wood, w: 9 });
  }
  for (const dy of [-26, -10]) {
    p.strokes.push({
      d: art.sk.seg([from, y + dy], [to, y + dy + art.sk.rs(3)], 1.2, 0),
      color: C.wood,
      w: 6,
    });
  }
}

function ditch(art: Art, y: number, h: number): void {
  const pts: Pt[] = [
    [-10, y],
    [330, y + 8],
    [680, y - 4],
    [1010, y + 6],
    [1010, y + h],
    [640, y + h - 6],
    [300, y + h + 6],
    [-10, y + h],
  ];
  art.shape(pts, { fill: C.blue, gap: 9, w: 9, angle: 4, thin: true, amp: 1.5 });
}

function reeds(art: Art, xs: number[], y: number): void {
  const p = art.prop();
  for (const x of xs) {
    for (const dx of [-12, 0, 11]) {
      const top: Pt = [x + dx * 1.6 + art.sk.rs(5), y - art.sk.rnd(90, 150)];
      p.strokes.push({ d: art.sk.seg([x + dx, y], top, 2.5, 0), color: C.greenDark, w: 5 });
      if (dx === 0)
        p.strokes.push({
          d: art.sk.seg([top[0], top[1] + 4], [top[0] + 1, top[1] + 34], 0.5, 0),
          color: C.wood,
          w: 12,
        });
    }
  }
}

/** The blank page of the prologue: almost nothing, so the first colour is an event. */
function blankPage(art: Art): void {
  art.sun(840, 128, 50);
  art.cloud(190, 130, 0.7);
  art.ground(900, C.green);
  tulips(art, [90, 250, 760, 930], 966);
}

function meadow(art: Art): void {
  art.sky(HZ);
  art.cloud(150, 92, 0.7);
  art.cloud(620, 110, 0.8);
  art.sun(880, 92, 42);
  art.ground(HZ, C.green);
  art.tree(70, HZ + 2, 126);
  art.windmill(770, HZ + 2, 0.9);
  art.sails(770, HZ + 2 - 126, 0.42, 0.9);
  art.house(560, HZ + 2, 74, 46);
  art.tree(950, HZ + 2, 110);
  tulips(art, [30, 120, 300, 420, 690, 880, 975], 910);
  art.tufts(34, { x: 14, y: 900, w: 972, h: 110 });
}

function cows(art: Art): void {
  art.sky(HZ);
  art.cloud(420, 84, 0.86);
  art.cloud(860, 120, 0.56);
  art.sun(120, 96, 40);
  art.ground(HZ, C.green);
  art.house(120, HZ + 2, 150, 84, C.red, C.roof);
  art.tree(330, HZ + 2, 104);
  art.tree(900, HZ + 2, 132);
  fence(art, HZ + 40, 380, 860);
  ditch(art, 930, 46);
  art.tufts(26, { x: 14, y: 880, w: 972, h: 44 });
}

function garden(art: Art): void {
  art.sky(HZ);
  art.cloud(240, 100, 0.74);
  art.cloud(700, 76, 0.6);
  art.sun(900, 110, 40);
  art.ground(HZ, C.green);
  art.house(700, HZ + 2, 170, 96, '#ffe29a', C.roof);
  art.tree(120, HZ + 2, 140);
  art.tree(560, HZ + 2, 92);
  fence(art, HZ + 44, -10, 520);
  for (let i = 0; i < 3; i++) {
    const y = 900 + i * 40;
    art.shape(
      [
        [40 + i * 14, y],
        [960 - i * 10, y + 4],
        [966 - i * 10, y + 24],
        [34 + i * 14, y + 22],
      ],
      { fill: C.mud, gap: 8, w: 8, angle: 12, thin: true, amp: 1.4 },
    );
  }
}

function windmill(art: Art): void {
  art.sky(HZ);
  art.cloud(160, 120, 0.8);
  art.cloud(880, 86, 0.6);
  art.sun(640, 84, 38);
  art.ground(HZ, C.green);
  art.tree(60, HZ + 2, 100);
  art.house(880, HZ + 2, 90, 54);
  art.windmill(330, HZ + 10, 1.1);
  art.sails(330, HZ + 10 - 154, 0.2, 1.1);
  ditch(art, 940, 40);
  tulips(art, [60, 160, 520, 640, 760, 900], 916);
}

/** Snurk's page: the meadow he uses as a mattress. He himself is drawn by the scene. */
function snurk(art: Art): void {
  art.sky(HZ);
  art.cloud(110, 86, 0.6);
  art.cloud(900, 110, 0.7);
  art.sun(520, 70, 34);
  art.ground(HZ, C.green);
  art.tree(50, HZ + 2, 110);
  art.tree(960, HZ + 2, 120);
  tulips(art, [40, 180, 330, 650, 820, 960], 930);
  art.tufts(30, { x: 14, y: 890, w: 972, h: 120 });
}

function detour(art: Art): void {
  art.sky(HZ);
  art.cloud(300, 96, 0.8);
  art.sun(820, 100, 40);
  art.ground(HZ, C.green);
  art.tree(880, HZ + 2, 120);
  ditch(art, HZ + 6, 44);
  reeds(art, [60, 190, 420, 640, 760], HZ + 40);
  ditch(art, 934, 50);
  reeds(art, [90, 330, 560, 900], 1000);
}

/** The page where a drawing is brought to life: the sketchbook's own paper, and a little weather. */
function bringToLife(art: Art): void {
  art.sun(872, 112, 44);
  art.cloud(140, 108, 0.62);
  art.ground(930, C.yellow);
  tulips(art, [70, 180, 820, 940], 986);
}

const THEMES: Record<string, (art: Art) => void> = {
  'blank-page': blankPage,
  'bring-to-life': bringToLife,
  meadow,
  cows,
  'vegetable-garden': garden,
  windmill,
  snurk,
  'shortcut-polder': detour,
  ...CANAL_THEMES,
  ...CHEESE_THEMES,
  ...TULIP_THEMES,
  ...CASTLE_THEMES,
  ...BACK_THEMES,
};

/** The picture for a page's theme. A theme without a picture of its own gets the meadow. */
export function pageArt(theme: string): Art {
  let seed = 7;
  for (const ch of theme) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const art = new Art(new Sketcher(createRng(seed)));
  (THEMES[theme] ?? meadow)(art);
  return art;
}

/** The colour a chapter paints with: dabs, buttons, the map. */
export const CHAPTER_COLOUR: Record<number, string> = {
  0: C.coral,
  1: C.green,
  2: C.blue,
  3: C.cheese,
  4: C.red,
  5: C.violet,
  6: C.orange,
  7: C.pink,
  // the lines of the maths journeys (src/content/journeys.ts)
  11: '#ffb84d',
  12: C.blue,
  13: C.pink,
  14: C.green,
  15: C.violet,
  16: C.red,
  17: '#2bb3a3',
  18: C.orange,
};
