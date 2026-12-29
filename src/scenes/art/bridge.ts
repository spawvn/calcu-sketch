/**
 * The bridges of the Canals: humpbacked, of red brick, with pale stone round the arches, an iron railing, lamps, and
 * the bicycle that leans on every bridge in this land.
 */
import { C, ellipsePts, type Pt, polyPath, smoothPath } from '../../engine/sketch';
import type { Art } from './scenery';

const BRICK = '#c96a4a';
const STONE = '#efe3cc';
const SHADE = '#27588f';
const IRON = '#2f4a45';

export interface BridgeLook {
  /** Its middle, the height of the water it stands in, how wide it is, and how high its hump is. */
  cx: number;
  y: number;
  w: number;
  rise: number;
  lamps?: boolean;
  bike?: boolean;
  /** A duck swims through the middle arch. */
  duck?: boolean;
}

export function bridge(art: Art, { cx, y, w, rise, lamps, bike, duck }: BridgeLook): void {
  /** How high the road is over the water, `dx` from the middle. */
  const road = (dx: number): number => {
    const k = Math.min(1, Math.abs(dx) / (w / 2));
    return 30 + rise * (0.5 + 0.5 * Math.cos(k * Math.PI));
  };
  const along = (up: number, reach = 1, steps = 22): Pt[] => {
    const pts: Pt[] = [];
    for (let i = 0; i <= steps; i++) {
      const dx = (i / steps - 0.5) * w * reach;
      pts.push([cx + dx, y - road(dx) - up]);
    }
    return pts;
  };
  const big = Math.min(w * 0.17, rise * 0.92);
  const small = big * 0.56;
  const aside = big + small + w * 0.065;
  const arches = [
    { x: cx - aside, r: small },
    { x: cx, r: big },
    { x: cx + aside, r: small },
  ];
  const half = (x: number, r: number, from = 0): Pt[] => {
    const pts: Pt[] = [];
    for (let i = 0; i <= 14; i++) {
      const a = Math.PI * (1 - i / 14);
      pts.push([x + Math.cos(a) * r, y - from - Math.sin(a) * r]);
    }
    return pts;
  };

  // the railing stands behind the edge of the road
  const rail = art.prop();
  const high = 25;
  for (let dx = -w * 0.45; dx <= w * 0.451; dx += w * 0.045)
    rail.strokes.push({
      d: art.sk.seg([cx + dx, y - road(dx)], [cx + dx, y - road(dx) - high], 0.5, 0),
      color: IRON,
      w: 3.2,
    });
  rail.lines.push(art.sk.smooth(along(high, 0.9), { amp: 0.6, passes: 2, step: 26 }));
  rail.thin.push(art.sk.smooth(along(high * 0.45, 0.9), { amp: 0.5, passes: 1, step: 26 }));

  if (lamps)
    for (const s of [-1, 1]) {
      const dx = s * w * 0.3;
      const [lx, foot] = [cx + dx, y - road(dx)];
      const post = art.prop();
      post.lines.push(art.sk.seg([lx, foot], [lx, foot - 56], 0.6, 0));
      art.shape(
        [
          [lx - 6, foot - 56],
          [lx + 6, foot - 56],
          [lx + 10, foot - 76],
          [lx - 10, foot - 76],
        ],
        { fill: C.yellow, gap: 4, w: 5, angle: 80, thin: true, amp: 0.5 },
      );
      art.shape(
        [
          [lx - 13, foot - 76],
          [lx, foot - 87],
          [lx + 13, foot - 76],
        ],
        { fill: IRON, gap: 3, w: 4, angle: 0, thin: true, amp: 0.5 },
      );
    }

  if (bike) bicycle(art, cx - w * 0.07, y - road(w * 0.07) - 1);

  // the wall, brick by brick
  const wall: Pt[] = [...along(0), [cx + w / 2 + 8, y + 8], [cx - w / 2 - 8, y + 8]];
  art.shape(wall, { fill: BRICK, gap: 7, w: 8, angle: 35, amp: 0.8 });
  const bricks = art.prop();
  for (let row = 0; row * 13 < rise + 24; row++) {
    const by = y - 10 - row * 13;
    for (let bx = cx - w * 0.47 + (row % 2) * 15; bx < cx + w * 0.47; bx += 30) {
      if (y - by > road(bx - cx) - 19 || y - by > road(bx + 14 - cx) - 19) continue;
      if (arches.some((a) => Math.hypot(bx + 7 - a.x, y - by) < a.r + 23)) continue;
      // a wall is hinted at, not counted out
      if (art.sk.rnd(1) < 0.3) continue;
      bricks.thin.push(art.sk.seg([bx, by], [bx + 13, by], 0.5, 0));
    }
  }
  // the pale edge of the road
  art.shape([...along(0), ...along(-11).reverse()], { fill: STONE, gap: 5, w: 6, angle: 60, amp: 0.7 });

  for (const { x, r } of arches) {
    // stones set round the arch, with the keystone on top
    const ring = 11 + r * 0.05;
    art.shape([...half(x, r + ring), ...half(x, r).reverse()], {
      fill: STONE,
      gap: 5,
      w: 6,
      angle: 60,
      amp: 0.6,
    });
    const joints = art.prop();
    const n = r > 40 ? 11 : 7;
    for (let i = 1; i < n; i++) {
      const a = (Math.PI * i) / n;
      const at = (d: number): Pt => [x + Math.cos(a) * d, y - Math.sin(a) * d];
      joints.thin.push(art.sk.seg(at(r + 1), at(r + ring - 1), 0.3, 0));
    }
    // under it: shade, and the water going on
    const hole = art.prop();
    const inside = half(x, r);
    hole.paper.push(polyPath(inside));
    hole.solid.push({ d: polyPath(inside), fill: SHADE, op: 0.75 });
    hole.fills.push({
      d: art.sk.hachure([inside], { angle: 0, gap: 8, jit: 2 }),
      color: C.blue,
      w: 5,
      op: 0.7,
    });
    hole.lines.push(art.sk.smooth(inside, { amp: 0.6, passes: 2, step: 16 }));
  }

  // the water laps at its feet
  const lap = art.prop();
  lap.paper.push(polyPath(rectOf(cx - w / 2 - 14, y + 2, w + 28, 12)));
  lap.solid.push({ d: polyPath(rectOf(cx - w / 2 - 14, y + 2, w + 28, 12)), fill: C.blue, op: 0.85 });
  const waves: Pt[] = [];
  for (let i = 0; i <= 30; i++) waves.push([cx - w / 2 - 12 + ((w + 24) * i) / 30, y + 3 + (i % 2) * 3]);
  lap.thin.push(art.sk.smooth(waves, { amp: 0.5, passes: 2, step: 18 }));
  for (const { x, r } of arches)
    for (const [k, down] of [
      [0.8, 20],
      [0.5, 30],
    ] as const)
      lap.strokes.push({
        d: art.sk.seg([x - r * k, y + down], [x + r * k, y + down + 1], 1, 0),
        color: '#bfe3f7',
        w: 4,
      });
  if (duck) duckling(art, cx + big * 0.12, y + 4);
}

const rectOf = (x: number, y: number, w: number, h: number): Pt[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

/** A bicycle against the railing, seen from the side. `x` is between its wheels, `y` the road. */
function bicycle(art: Art, x: number, y: number): void {
  const r = 15;
  const p = art.prop();
  const wheel = (wx: number): void => {
    p.lines.push(art.sk.curve(ellipsePts(wx, y - r, r, r, 14), { amp: 0.4 }));
    p.solid.push({ d: smoothPath(ellipsePts(wx, y - r, 2.6, 2.6, 8), true), fill: C.ink });
  };
  wheel(x - 23);
  wheel(x + 23);
  const [back, front, pedal, saddle, neck]: Pt[] = [
    [x - 23, y - r],
    [x + 23, y - r],
    [x - 3, y - r + 2],
    [x - 10, y - 38],
    [x + 16, y - 40],
  ] as [Pt, Pt, Pt, Pt, Pt];
  const frame = art.prop();
  for (const [a, b] of [
    [back, pedal],
    [back, saddle],
    [pedal, saddle],
    [pedal, neck],
    [saddle, neck],
    [neck, front],
  ] as [Pt, Pt][]) {
    frame.strokes.push({ d: art.sk.seg(a, b, 0.4, 0), color: C.red, w: 4.5 });
    frame.thin.push(art.sk.seg(a, b, 0.4, 0));
  }
  frame.lines.push(
    art.sk.seg([x - 17, y - 42], [x - 4, y - 42], 0.3, 0),
    art.sk.smooth(
      [
        [x + 16, y - 40],
        [x + 13, y - 49],
        [x + 3, y - 49],
      ],
      { amp: 0.3, passes: 2, step: 10 },
    ),
  );
}

/** A duck on the water, on its way through. */
function duckling(art: Art, x: number, y: number): void {
  art.shape(
    [
      [x - 21, y - 14],
      [x - 8, y - 11],
      [x + 9, y - 12],
      [x + 17, y - 4],
      [x + 10, y + 5],
      [x - 10, y + 5],
      [x - 18, y - 3],
    ],
    { fill: C.yellow, gap: 4, w: 5, angle: 20, smooth: true, amp: 0.4 },
  );
  art.shape(ellipsePts(x + 12, y - 19, 9.5, 9, 12), {
    fill: C.yellow,
    gap: 4,
    w: 5,
    angle: 20,
    smooth: true,
    amp: 0.4,
  });
  art.shape(
    [
      [x + 20, y - 21],
      [x + 31, y - 17],
      [x + 20, y - 14],
    ],
    { fill: C.orange, gap: 3, w: 4, thin: true, amp: 0.3 },
  );
  const eye = art.prop();
  eye.solid.push({ d: smoothPath(ellipsePts(x + 14, y - 21, 2, 2.4, 8), true), fill: C.ink });
}
