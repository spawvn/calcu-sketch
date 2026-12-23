/**
 * Scenery building blocks, shared by all places. Each call adds one prop (see engine/sketch.ts) to the list.
 * Ported from the style frame, then grown as the chapters needed more.
 */
import {
  C,
  ellipsePts,
  newProp,
  type Prop,
  type Pt,
  polyPath,
  rrectPts,
  type Sketcher,
  smoothPath,
} from '../../engine/sketch';

export class Art {
  readonly props: Prop[] = [];
  constructor(readonly sk: Sketcher) {}

  prop(): Prop {
    const p = newProp();
    this.props.push(p);
    return p;
  }

  /** A flat wash from the top of the page down to the horizon. */
  sky(horizon: number, color: string = C.sky, width = 1000): Prop {
    const p = this.prop();
    const poly: Pt[] = [
      [-10, -10],
      [width + 10, -10],
      [width + 10, horizon],
      [-10, horizon],
    ];
    p.solid.push({ d: polyPath(poly), fill: color, op: 0.4 });
    p.fills.push({ d: this.sk.hachure([poly], { angle: -12, gap: 15, jit: 16 }), color, w: 12, op: 0.42 });
    return p;
  }

  cloud(x: number, y: number, s: number): Prop {
    const base: Pt[] = [
      [-80, 20],
      [-40, 30],
      [0, 32],
      [45, 30],
      [80, 18],
      [86, 0],
      [70, -16],
      [50, -18],
      [42, -38],
      [16, -48],
      [-8, -40],
      [-18, -28],
      [-42, -36],
      [-62, -22],
      [-66, -6],
      [-84, 4],
    ];
    const pts: Pt[] = base.map(([a, b]) => [x + a * s, y + b * s]);
    const p = this.prop();
    p.paper.push(smoothPath(pts, true));
    p.strokes.push({
      d: this.sk.smooth(
        [
          [x - 44 * s, y + 17 * s],
          [x, y + 21 * s],
          [x + 46 * s, y + 16 * s],
        ],
        { amp: 1, passes: 1 },
      ),
      color: '#bfe3f7',
      w: 6,
    });
    p.lines.push(this.sk.curve(pts, { amp: 1.3 }));
    return p;
  }

  sun(x: number, y: number, r: number): Prop {
    const p = this.prop();
    const c = ellipsePts(x, y, r, r, 18);
    p.paper.push(smoothPath(c, true));
    p.fills.push({
      d: this.sk.hachure([c], { angle: -45, gap: 9, jit: 3.5 }),
      color: C.yellow,
      w: 8,
      op: 0.95,
    });
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * Math.PI * 2 + 0.2;
      const r1 = r + 13 + this.sk.rs(2);
      const r2 = r + 31 + this.sk.rs(7);
      p.strokes.push({
        d: this.sk.seg(
          [x + Math.cos(a) * r1, y + Math.sin(a) * r1],
          [x + Math.cos(a) * r2, y + Math.sin(a) * r2],
          0.8,
          1,
        ),
        color: C.orange,
        w: 4.5,
      });
    }
    p.lines.push(this.sk.curve(c, { amp: 1.4 }));
    return p;
  }

  /** Flat land from the horizon down, scribbled in one colour. `holes` are left as bare paper. */
  ground(
    horizon: number,
    color: string = C.green,
    holes: Pt[][] = [],
    o: { width?: number; bottom?: number; angle?: number } = {},
  ): Prop {
    const { width = 1000, bottom = 1034, angle = -40 } = o;
    const p = this.prop();
    const poly: Pt[] = [
      [-10, horizon],
      [width + 10, horizon],
      [width + 10, bottom],
      [-10, bottom],
    ];
    p.solid.push({
      d: polyPath(poly) + holes.map((h) => smoothPath(h, true)).join(''),
      fill: color,
      op: 0.5,
      evenodd: true,
    });
    p.fills.push({
      d: this.sk.hachure([poly, ...holes], { angle, gap: 12.5, jit: 5 }),
      color,
      w: 11.5,
      op: 0.62,
    });
    p.shade.push(this.sk.hachure([poly, ...holes], { angle, gap: 15, jit: 6 }));
    const hz: Pt[] = [];
    for (let x = -10; x <= width + 10; x += 40) hz.push([x, horizon + Math.sin(x / 130) * 2.5]);
    p.lines.push(this.sk.smooth(hz, { amp: 1.1, passes: 2, step: 40 }));
    return p;
  }

  /** A filled, outlined shape: the workhorse for anything not listed here. */
  shape(
    pts: Pt[],
    o: {
      fill?: string;
      smooth?: boolean;
      gap?: number;
      angle?: number;
      w?: number;
      op?: number;
      thin?: boolean;
      amp?: number;
      paper?: boolean;
      shade?: boolean;
    } = {},
  ): Prop {
    const {
      fill,
      smooth = false,
      gap = 8,
      angle = -35,
      w = 7,
      op = 0.9,
      thin = false,
      amp = 1.1,
      paper = true,
      shade = false,
    } = o;
    const p = this.prop();
    if (paper) p.paper.push(smooth ? smoothPath(pts, true) : polyPath(pts));
    if (fill) p.fills.push({ d: this.sk.hachure([pts], { angle, gap, jit: gap * 0.3 }), color: fill, w, op });
    if (shade) p.shade.push(this.sk.hachure([pts], { angle, gap: gap * 1.6, jit: gap * 0.4 }));
    const outline = smooth ? this.sk.curve(pts, { amp }) : this.sk.poly(pts, { amp });
    (thin ? p.thin : p.lines).push(outline);
    return p;
  }

  windmill(x: number, y: number, s = 1): Prop {
    const p = this.prop();
    const th = 132 * s;
    const tower: Pt[] = [
      [x - 40 * s, y],
      [x - 23 * s, y - th],
      [x + 23 * s, y - th],
      [x + 40 * s, y],
    ];
    const cap: Pt[] = [
      [x - 27 * s, y - th + 2 * s],
      [x - 23 * s, y - th - 17 * s],
      [x, y - th - 28 * s],
      [x + 23 * s, y - th - 17 * s],
      [x + 27 * s, y - th + 2 * s],
      [x, y - th + 5 * s],
    ];
    p.paper.push(polyPath(tower), smoothPath(cap, true));
    p.fills.push({
      d: this.sk.hachure([tower], { angle: -24, gap: 8.5 * s, jit: 2.5 }),
      color: C.brick,
      w: 7 * s,
      op: 0.9,
    });
    p.fills.push({
      d: this.sk.hachure([cap], { angle: -24, gap: 6 * s, jit: 1.5 }),
      color: '#6a5a8a',
      w: 5 * s,
      op: 0.92,
    });
    p.shade.push(this.sk.hachure([tower], { angle: -24, gap: 13 * s, jit: 3 }));
    p.lines.push(this.sk.poly(tower, { closed: false, amp: 1.3 }), this.sk.curve(cap, { amp: 0.9 }));
    p.thin.push(
      this.sk.smooth(
        [
          [x - 11 * s, y - 1],
          [x - 11 * s, y - 26 * s],
          [x, y - 36 * s],
          [x + 11 * s, y - 26 * s],
          [x + 11 * s, y - 1],
        ],
        { amp: 0.6, passes: 2, step: 14 },
      ),
    );
    p.thin.push(
      this.sk.poly(
        [
          [x - 8 * s, y - 72 * s],
          [x + 8 * s, y - 72 * s],
          [x + 8 * s, y - 90 * s],
          [x - 8 * s, y - 90 * s],
        ],
        { amp: 0.5, over: 1.5 },
      ),
    );
    return p;
  }

  /** The four sails of a windmill around a hub, at angle `a0` (radians). Its own prop, so it can turn. */
  sails(hx: number, hy: number, a0: number, s = 1): Prop {
    const p = this.prop();
    for (let k = 0; k < 4; k++) {
      const a = a0 + (k * Math.PI) / 2;
      const d: Pt = [Math.cos(a), Math.sin(a)];
      const n: Pt = [-Math.sin(a), Math.cos(a)];
      const at = (t: number, q: number): Pt => [
        hx + (d[0] * t + n[0] * q) * s,
        hy + (d[1] * t + n[1] * q) * s,
      ];
      p.lines.push(this.sk.seg(at(-6, 0), at(112, 0), 1, 2));
      p.thin.push(
        this.sk.poly([at(30, 0), at(112, 0), at(112, 25), at(30, 25)], { amp: 0.7, over: 2, passes: 1 }),
      );
      p.thin.push(this.sk.seg(at(30, 12.5), at(112, 12.5), 0.6, 1));
      for (let t = 46; t < 110; t += 17) p.thin.push(this.sk.seg(at(t, 0), at(t, 25), 0.4, 1));
    }
    p.solid.push({ d: smoothPath(ellipsePts(hx, hy, 6 * s, 6 * s, 8), true), fill: C.ink });
    return p;
  }

  house(x: number, y: number, w: number, h: number, wall = '#ffe29a', roofColor: string = C.roof): Prop {
    const p = this.prop();
    const body: Pt[] = [
      [x - w / 2, y],
      [x - w / 2, y - h],
      [x + w / 2, y - h],
      [x + w / 2, y],
    ];
    const roof: Pt[] = [
      [x - w / 2 - 9, y - h + 2],
      [x, y - h - h * 0.78],
      [x + w / 2 + 9, y - h + 2],
    ];
    p.paper.push(polyPath(body), polyPath(roof));
    p.fills.push({
      d: this.sk.hachure([body], { angle: -30, gap: 7.5, jit: 2 }),
      color: wall,
      w: 6.5,
      op: 0.9,
    });
    p.fills.push({
      d: this.sk.hachure([roof], { angle: -30, gap: 6, jit: 2 }),
      color: roofColor,
      w: 5.5,
      op: 0.92,
    });
    p.shade.push(this.sk.hachure([roof], { angle: -30, gap: 9, jit: 2 }));
    p.lines.push(this.sk.poly(body, { closed: false, amp: 1 }), this.sk.poly(roof, { amp: 1 }));
    const dw = w * 0.19;
    p.thin.push(
      this.sk.poly(
        [
          [x - w * 0.3, y],
          [x - w * 0.3, y - h * 0.52],
          [x - w * 0.3 + dw, y - h * 0.52],
          [x - w * 0.3 + dw, y],
        ],
        { closed: false, amp: 0.5, over: 1 },
      ),
    );
    p.thin.push(
      this.sk.poly(
        [
          [x + w * 0.08, y - h * 0.3],
          [x + w * 0.3, y - h * 0.3],
          [x + w * 0.3, y - h * 0.65],
          [x + w * 0.08, y - h * 0.65],
        ],
        { amp: 0.5, over: 1.5 },
      ),
    );
    return p;
  }

  tree(x: number, y: number, h: number, crownColor: string = C.greenDark): Prop {
    const p = this.prop();
    const crown = this.sk.blob(x, y - h * 0.68, h * 0.4, h * 0.36, 16, [
      [2, 0.06],
      [3, 0.08],
      [5, 0.05],
    ]);
    const trunk: Pt[] = [
      [x - 6, y],
      [x - 4, y - h * 0.44],
      [x + 4, y - h * 0.44],
      [x + 6, y],
    ];
    p.paper.push(polyPath(trunk), smoothPath(crown, true));
    p.fills.push({
      d: this.sk.hachure([trunk], { angle: 80, gap: 4.5, jit: 1 }),
      color: C.wood,
      w: 4.5,
      op: 0.95,
    });
    p.fills.push({
      d: this.sk.hachure([crown], { angle: -40, gap: 8.5, jit: 3.5 }),
      color: crownColor,
      w: 7.5,
      op: 0.9,
    });
    p.shade.push(this.sk.hachure([crown], { angle: -40, gap: 12, jit: 3 }));
    p.lines.push(
      this.sk.seg(trunk[1] as Pt, trunk[0] as Pt, 0.7, 1),
      this.sk.seg(trunk[2] as Pt, trunk[3] as Pt, 0.7, 1),
      this.sk.curve(crown, { amp: 1.3 }),
    );
    return p;
  }

  tulip(x: number, y: number, h: number, color: string): Prop {
    const p = this.prop();
    const top: Pt = [x + this.sk.rs(4), y - h];
    const stem = C.greenDark;
    p.strokes.push({
      d: this.sk.smooth([[x, y], [x + this.sk.rs(3), y - h * 0.5], top], { amp: 0.5, passes: 1, step: 20 }),
      color: stem,
      w: 3.4,
    });
    p.strokes.push({
      d: this.sk.smooth(
        [
          [x, y - 3],
          [x - 9, y - h * 0.36],
          [x - 13, y - h * 0.6],
        ],
        { amp: 0.5, passes: 1, step: 14 },
      ),
      color: stem,
      w: 3.4,
    });
    p.strokes.push({
      d: this.sk.smooth(
        [
          [x, y - 5],
          [x + 9, y - h * 0.32],
          [x + 12, y - h * 0.54],
        ],
        { amp: 0.5, passes: 1, step: 14 },
      ),
      color: stem,
      w: 3.4,
    });
    const s = h / 44;
    const cup: Pt[] = (
      [
        [-8, 3],
        [-10, -9],
        [-9, -19],
        [-4, -12],
        [0, -21],
        [4, -12],
        [9, -19],
        [10, -9],
        [8, 3],
        [0, 7],
      ] as Pt[]
    ).map(([a, b]) => [top[0] + a * s, top[1] + b * s]);
    p.paper.push(polyPath(cup));
    p.fills.push({ d: this.sk.hachure([cup], { angle: -60, gap: 4.6, jit: 1.8 }), color, w: 4.4, op: 0.92 });
    p.thin.push(this.sk.poly(cup, { amp: 0.5, over: 1, passes: 1 }));
    return p;
  }

  /** Little tufts of grass scattered over an area, skipping wherever `blocked` says. */
  tufts(
    n: number,
    area: { x: number; y: number; w: number; h: number },
    blocked: (x: number, y: number) => boolean = () => false,
    color: string = C.greenDark,
  ): Prop {
    const p = this.prop();
    let made = 0;
    let guard = 0;
    while (made < n && guard++ < n * 20) {
      const x = this.sk.rnd(area.x, area.x + area.w);
      const y = this.sk.rnd(area.y, area.y + area.h);
      if (blocked(x, y)) continue;
      for (const dx of [-6, 0, 6]) {
        p.strokes.push({
          d: this.sk.seg(
            [x + dx * 0.5, y],
            [x + dx * 1.3 + this.sk.rs(1.5), y - this.sk.rnd(9, 15)],
            0.4,
            0.5,
          ),
          color,
          w: 2.6,
        });
      }
      made++;
    }
    return p;
  }

  /** A bare, sand-coloured patch with a soft outline: parade grounds, paths, pads. */
  pad(
    x: number,
    y: number,
    w: number,
    h: number,
    r = 28,
    color: string = C.sand,
  ): { prop: Prop; ring: Pt[] } {
    const p = this.prop();
    const ring = rrectPts(x, y, w, h, r);
    p.paper.push(smoothPath(ring, true));
    p.solid.push({ d: smoothPath(ring, true), fill: color });
    p.thin.push(this.sk.curve(ring, { amp: 1.2, passes: 2 }));
    return { prop: p, ring };
  }
}
