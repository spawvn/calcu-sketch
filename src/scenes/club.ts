/**
 * The Creature Club: everything the player has brought to life, in one place. Poke one and it does a trick.
 * No maths in here; the maths is how a drawing gets in.
 */
import { signal } from '@preact/signals';
import { FrameCache, type Living } from '../draw/living';
import type { Drawing } from '../draw/model';
import { livingOf, roomFor } from '../draw/shown';
import { RevealLayers } from '../engine/reveal';
import type { Scene, Stage } from '../engine/stage';
import { ease, type Scope } from '../engine/tween';
import { sfx } from '../platform/audio';
import { pageArt } from './art/polder';

/** The tricks a creature can do, in the order they are learned. The first one every creature knows. */
export const TRICKS = ['hop', 'spin', 'flip', 'grow', 'wiggle', 'zoom', 'bow', 'dance'] as const;
export type Trick = (typeof TRICKS)[number];

interface Member {
  l: Living;
  busy: boolean;
  /** Where it lives on the lawn, and where it is strolling to. */
  home: number;
  goal: number;
  /** How long it stands still before the next stroll, in ms. */
  rest: number;
}

/** The most creatures on the lawn at once: the newest ones, when there are more. */
const ROOM = 24;

export class ClubScene implements Scene {
  /** The trick done last, and how many pokes there have been: for the panel beside the page. */
  readonly last = signal<Trick | null>(null);
  readonly pokes = signal(0);
  readonly members: Member[] = [];
  private frames = new FrameCache();
  private layers: RevealLayers | null = null;
  private scope: Scope | null = null;
  private turn = 0;

  constructor(
    drawings: Drawing[],
    /** How many of TRICKS the creatures know. */
    readonly tricks: number,
  ) {
    const cast = drawings.slice(-ROOM);
    const n = cast.length;
    const perRow = n <= 4 ? Math.max(1, n) : n <= 10 ? 5 : 6;
    const rows = Math.ceil(n / perRow);
    const size = rows <= 2 ? 150 : rows === 3 ? 128 : 104;
    cast.forEach((d, i) => {
      const l = livingOf(d, this.frames);
      const row = Math.floor(i / perRow);
      const inRow = Math.min(perRow, n - row * perRow);
      // what needs more room gets it only as far as its place in the row goes: in a full club six stand in a row
      const place = 860 / perRow;
      l.size = d.kind === 'hero' ? size * 1.12 : Math.min(size * roomFor(d), Math.max(size, place * 1.14));
      l.x = 500 + ((i % perRow) - (inRow - 1) / 2) * place;
      l.y = rows === 1 ? 720 : 520 + row * (430 / (rows - 1));
      this.members.push({ l, busy: false, home: l.x, goal: l.x, rest: 600 + ((i * 733) % 2600) });
    });
  }

  enter(stage: Stage): void {
    const scope = stage.scope.child();
    this.scope = scope;
    this.frames.pagePx = stage.pagePixelScale;
    this.layers = new RevealLayers(stage, pageArt('club').props, 5);
    // the club is always in colour
    void this.layers.revealAll(scope, 500);
  }

  exit(): void {
    this.scope?.dispose();
    this.scope = null;
    this.layers = null;
    this.frames.clear();
  }

  relayout(stage: Stage): void {
    this.frames.pagePx = stage.pagePixelScale;
    this.frames.clear();
    this.layers?.rebuild(stage);
  }

  /** A poke: the creature in front at that spot does the next trick it knows. */
  tap(x: number, y: number): void {
    let hit: Member | null = null;
    for (const m of this.members) {
      const { l } = m;
      const inside = Math.abs(x - l.x) <= l.width / 2 + 14 && y <= l.y + 14 && y >= l.y - l.height - 14;
      if (inside && (!hit || l.y > hit.l.y)) hit = m;
    }
    if (hit) this.poke(hit);
  }

  /** Pokes the member with this number (for the keyboard, and for tests). */
  pokeAt(i: number): void {
    const m = this.members[i];
    if (m) this.poke(m);
  }

  private poke(m: Member): void {
    if (m.busy || !this.scope) return;
    const trick = TRICKS[this.turn++ % Math.max(1, Math.min(this.tricks, TRICKS.length))] as Trick;
    this.last.value = trick;
    this.pokes.value++;
    sfx('pop');
    m.busy = true;
    void this.perform(m.l, trick, this.scope).then(() => {
      m.busy = false;
      m.goal = m.l.x;
      m.rest = 900;
    });
  }

  private async perform(l: Living, trick: Trick, scope: Scope): Promise<void> {
    const h = l.height;
    switch (trick) {
      case 'hop':
        await l.jump(scope, l.x, l.y, h * 0.6, 300);
        await l.jump(scope, l.x, l.y, h * 0.35, 240);
        break;
      case 'spin':
        await scope.run(
          620,
          (k) => {
            l.rot = k * Math.PI * 2;
            l.lift = Math.sin(k * Math.PI) * h * 0.5;
          },
          ease.inOutQuad,
        );
        l.rot = 0;
        l.lift = 0;
        break;
      case 'flip':
        for (let i = 0; i < 2; i++) {
          await scope.run(260, (k) => {
            l.sx = Math.cos(k * Math.PI);
            l.lift = Math.sin(k * Math.PI) * h * 0.25;
          });
          l.sx = 1;
          l.facing *= -1;
        }
        l.lift = 0;
        break;
      case 'grow':
        await scope.run(380, (k) => (l.sx = l.sy = 1 + 0.6 * k), ease.outBack);
        await scope.wait(260);
        await scope.run(240, (k) => (l.sx = l.sy = 1.6 - 0.6 * k), ease.inOutQuad);
        l.sx = 1;
        l.sy = 1;
        break;
      case 'wiggle':
        await scope.run(760, (k) => (l.rot = 0.3 * Math.sin(k * Math.PI * 7) * (1 - k)));
        l.rot = 0;
        break;
      case 'zoom': {
        const x0 = l.x;
        const dir = x0 > 500 ? -1 : 1;
        l.facing = dir;
        await scope.run(260, (k) => (l.x = x0 + dir * 300 * k), ease.inQuad);
        l.facing = -dir;
        await scope.run(420, (k) => (l.x = x0 + dir * 300 * (1 - k)), ease.outQuad);
        l.x = x0;
        break;
      }
      case 'bow':
        await scope.run(300, (k) => {
          l.sy = 1 - 0.3 * k;
          l.rot = 0.2 * k * l.facing;
        });
        await scope.wait(320);
        await scope.run(260, (k) => {
          l.sy = 0.7 + 0.3 * k;
          l.rot = 0.2 * (1 - k) * l.facing;
        });
        l.sy = 1;
        l.rot = 0;
        break;
      case 'dance': {
        const x0 = l.x;
        await l.jump(scope, x0 - 50, l.y, h * 0.4, 240);
        await l.jump(scope, x0 + 50, l.y, h * 0.4, 280);
        await l.jump(scope, x0, l.y, h * 0.4, 240);
        await scope.run(420, (k) => (l.rot = k * Math.PI * 2), ease.inOutQuad);
        l.rot = 0;
        break;
      }
    }
  }

  update(dt: number): void {
    for (const m of this.members) {
      const { l } = m;
      l.update(dt);
      if (m.busy) continue;
      // a little stroll now and then, never far from home
      const d = m.goal - l.x;
      if (Math.abs(d) > 2) {
        l.facing = d > 0 ? 1 : -1;
        l.x += Math.sign(d) * Math.min(Math.abs(d), dt * 0.045);
      } else {
        m.rest -= dt;
        if (m.rest <= 0) {
          m.goal = m.home + (((Math.round(l.x * 7 + m.home * 13) % 9) - 4) / 4) * 46;
          m.rest = 1800 + ((Math.round(l.x * 31) % 7) + 1) * 420;
        }
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, stage: Stage): void {
    this.layers?.draw(ctx);
    // the ones at the back first
    const order = [...this.members].sort((a, b) => a.l.y - b.l.y);
    for (const m of order) m.l.draw(ctx, stage.pagePixelScale);
  }
}
