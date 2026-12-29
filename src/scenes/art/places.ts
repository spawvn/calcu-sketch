/** Pictures of places seen from afar: the Ink Castle for the story scenes, and the map of Scribbleland. */
import { createRng } from '../../core/rng';
import { C, ellipsePts, type Pt, polyPath, Sketcher } from '../../engine/sketch';
import { Art } from './scenery';

const rect = (x: number, y: number, w: number, h: number): Pt[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

/** A castle of ink: a wall with battlements, two towers and a gate. `s` scales it around its base centre. */
export function castle(art: Art, cx: number, base: number, s = 1): void {
  const wall = (x: number, w: number, h: number, teeth: number) => {
    const x0 = cx + x * s;
    const top = base - h * s;
    const pts: Pt[] = [[x0, base]];
    const tw = (w * s) / (teeth * 2 - 1);
    pts.push([x0, top]);
    for (let i = 0; i < teeth * 2 - 1; i++) {
      const up = i % 2 === 0;
      const y = up ? top - 16 * s : top;
      if (i > 0) pts.push([x0 + i * tw, y]);
      else pts[1] = [x0, y];
      pts.push([x0 + (i + 1) * tw, y]);
    }
    pts.push([x0 + w * s, base]);
    art.shape(pts, { fill: C.violet, gap: 7, w: 7, angle: 70 });
  };
  wall(-150, 300, 110, 6);
  wall(-190, 80, 190, 3);
  wall(110, 80, 190, 3);
  art.shape(
    [
      [cx - 26 * s, base],
      [cx - 26 * s, base - 46 * s],
      [cx, base - 68 * s],
      [cx + 26 * s, base - 46 * s],
      [cx + 26 * s, base],
    ],
    { fill: C.ink, gap: 5, w: 6, angle: 90 },
  );
  for (const x of [-150, 150]) {
    art.shape(rect(cx + (x - 9) * s, base - 150 * s, 18 * s, 30 * s), { fill: C.yellow, gap: 5, w: 5 });
  }
}

/**
 * The hill the castle stands on: a broad top, wider than the castle, and slopes that run out into the land on both
 * sides. A path winds up to the gate.
 */
function hill(art: Art): void {
  const [top, foot] = [486, 668];
  const slope: Pt[] = [];
  for (let i = 0; i <= 40; i++) {
    const x = -10 + i * 25.5;
    // flat for 300 to either side of the middle, then down in one soft bend
    const k = Math.min(1, Math.max(0, (Math.abs(x - 500) - 290) / 220));
    slope.push([x, top + (foot - top) * (0.5 - 0.5 * Math.cos(k * Math.PI)) + Math.sin(x / 60) * 2]);
  }
  const p = art.prop();
  // below, its colour ends in an uneven sweep and without a line: a hill grows out of the ground
  const body: Pt[] = [...slope];
  for (let i = 30; i >= 0; i--) {
    const k = i / 30;
    body.push([-10 + k * 1020, 668 + Math.sin(k * Math.PI) * 58 + Math.sin(k * 21) * 7]);
  }
  p.paper.push(polyPath(body));
  p.solid.push({ d: polyPath(body), fill: C.green, op: 0.6 });
  p.fills.push({
    d: art.sk.hachure([body], { angle: -30, gap: 11, jit: 4 }),
    color: C.greenDark,
    w: 11,
    op: 0.62,
  });
  p.lines.push(art.sk.smooth(slope, { amp: 1.2, passes: 2, step: 40 }));
  const path: Pt[] = [
    [474, 490],
    [526, 490],
    [548, 530],
    [514, 572],
    [520, 616],
    [600, 668],
    [640, 740],
    [520, 740],
    [476, 672],
    [430, 618],
    [444, 562],
    [486, 524],
  ];
  art.shape(path, { fill: C.sand, gap: 9, w: 10, angle: -12, smooth: true, thin: true });
}

/** The Evil Eraser's castle on its hill, for the end of the prologue. The eraser himself is drawn by the scene. */
export function castleArt(): Art {
  const art = new Art(new Sketcher(createRng(936)));
  art.sky(560, C.violet);
  art.cloud(170, 150, 0.8);
  art.cloud(840, 230, 0.6);
  art.ground(560, C.green);
  hill(art);
  castle(art, 500, 492, 1.3);
  // bushes against the foot of the wall, so that it stands in the grass and not on it
  for (const [x, r] of [
    [246, 24],
    [284, 17],
    [420, 15],
    [588, 16],
    [716, 18],
    [756, 25],
  ] as const)
    art.shape(art.sk.blob(x, 492, r * 1.25, r * 0.8, 12, [[3, 0.08]]), {
      fill: '#3f9150',
      gap: 6,
      w: 7,
      angle: -40,
      smooth: true,
      thin: true,
    });
  art.tree(92, 640, 132);
  art.tree(914, 636, 118);
  art.tufts(26, { x: 20, y: 700, w: 960, h: 300 });
  return art;
}

export interface MapNode {
  /** The page it stands for. */
  id: string;
  chapter: number;
  x: number;
  y: number;
  boss: boolean;
  detour: boolean;
}

export const ROW_Y: readonly number[] = [0, 902, 744, 586, 428, 270];
const COL_X: readonly number[] = [150, 325, 500, 675, 850];

/** The pages of the story as places on the map: five to a row, the rows winding upward to the castle. */
export function mapNodes(): MapNode[] {
  const nodes: MapNode[] = [];
  for (let c = 1; c <= 5; c++) {
    for (let i = 0; i < 5; i++) {
      const col = c % 2 === 1 ? i : 4 - i;
      nodes.push({
        id: i < 4 ? `c${c}p${i + 1}` : `c${c}boss`,
        chapter: c,
        x: COL_X[col] as number,
        y: ROW_Y[c] as number,
        boss: i === 4,
        detour: false,
      });
    }
  }
  return nodes;
}

/** Where a chapter's detour page sits: out on the bend after its boss. */
export function detourNode(chapter: number): MapNode {
  const right = chapter % 2 === 1;
  return {
    id: `c${chapter}detour`,
    chapter,
    x: right ? 942 : 58,
    y: (ROW_Y[chapter] as number) - 79,
    boss: false,
    detour: true,
  };
}

/** The map: a band of land for every place, with the castle at the top. */
export function mapArt(): Art {
  const art = new Art(new Sketcher(createRng(2026)));
  const band = (c: number, color: string, angle: number) => {
    const y = (ROW_Y[c] as number) - 104;
    art.shape(
      [
        [-10, y + art.sk.rs(4)],
        [500, y + art.sk.rs(6)],
        [1010, y + art.sk.rs(4)],
        [1010, y + 158],
        [-10, y + 158],
      ],
      { fill: color, gap: 11, w: 12, angle, thin: true, amp: 1.6 },
    );
    return y;
  };
  // the sky behind the castle
  art.sky(170, C.violet);
  art.cloud(180, 70, 0.5);
  art.cloud(520, 96, 0.44);
  // 5: the Ink Castle
  band(5, '#c9b8ee', -20);
  castle(art, 800, 196, 0.62);
  // 4: the Tulip Fields, in stripes
  const y4 = band(4, C.green, -50);
  const stripe = [C.red, C.yellow, C.pink];
  for (let i = 0; i < 3; i++) {
    art.shape(rect(-10, y4 + 8 + i * 19, 1020, 13), {
      fill: stripe[i] as string,
      gap: 6,
      w: 6,
      angle: 90,
      thin: true,
    });
  }
  // 3: the Cheese Mountains
  const y3 = band(3, C.sand, -35);
  for (const [x, w, h] of [
    [90, 170, 86],
    [410, 210, 98],
    [760, 180, 80],
  ] as const) {
    art.shape(
      [
        [x, y3 + 62],
        [x + w * 0.45, y3 + 62 - h],
        [x + w, y3 + 62],
      ],
      { fill: C.cheese, gap: 8, w: 8, angle: 60 },
    );
    art.shape(ellipsePts(x + w * 0.42, y3 + 34, 9, 7, 10), { fill: C.orange, smooth: true, gap: 4, w: 4 });
    art.shape(ellipsePts(x + w * 0.62, y3 + 48, 6, 5, 10), { fill: C.orange, smooth: true, gap: 4, w: 4 });
  }
  // 2: the Canals
  const y2 = band(2, C.blue, 4);
  for (const x of [70, 250, 590, 770, 930]) art.house(x, y2 + 6, 46, 40, x % 3 === 0 ? '#ffe29a' : C.pink);
  for (const x of [410, 870]) {
    art.shape(
      [
        [x - 34, y2 + 30],
        [x + 34, y2 + 30],
        [x + 24, y2 + 48],
        [x - 24, y2 + 48],
      ],
      { fill: C.wood, gap: 5, w: 6, angle: 10 },
    );
    art.shape(
      [
        [x, y2 + 30],
        [x, y2 - 6],
        [x + 26, y2 + 22],
      ],
      { fill: C.white, gap: 6, w: 5, angle: 30 },
    );
  }
  // 1: the Polder
  const y1 = band(1, C.green, -40);
  art.windmill(590, y1 + 64, 0.42);
  art.sails(590, y1 + 64 - 59, 0.5, 0.42);
  art.tree(240, y1 + 60, 56);
  art.tree(930, y1 + 62, 50);
  art.house(420, y1 + 60, 44, 28);
  // the strip the sketchbook's own edge stands on
  art.shape(rect(-10, (ROW_Y[1] as number) + 56, 1020, 80), {
    fill: C.sand,
    gap: 12,
    w: 12,
    angle: -8,
    thin: true,
  });
  return art;
}
