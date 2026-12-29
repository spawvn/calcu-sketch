/** The map of Scribbleland: every page of the story as a place on a winding road, grey until it is painted. */
import type { MapNews } from '../app/nav';
import type { StoryState } from '../core/story';
import { FrameCache, Living } from '../draw/living';
import type { Drawing } from '../draw/model';
import { crowned } from '../draw/shown';
import { drawText, FONT_NUM } from '../engine/paper';
import { RevealLayers } from '../engine/reveal';
import { C } from '../engine/sketch';
import type { Scene, Stage } from '../engine/stage';
import type { Scope } from '../engine/tween';
import { sfx } from '../platform/audio';
import { Eraser } from './art/eraser';
import { detourNode, type MapNode, mapArt, mapNodes, ROW_Y } from './art/places';
import { CHAPTER_COLOUR } from './art/polder';
import { POND_PAGE, Pond } from './pond';

const SPOT = 132;

export class MapScene implements Scene {
  readonly nodes: MapNode[] = mapNodes();
  /** Where the story goes on, or null when it has ended. */
  readonly current: MapNode | null;
  private done: Set<string>;
  private scope: Scope | null = null;
  private layers: RevealLayers | null = null;
  private frames = new FrameCache();
  private hero: Living;
  private villain = new Eraser(936);
  /** The player's own fish in the canal, once its page is painted. */
  readonly pond: Pond | null = null;
  private time = 0;
  private ended: boolean;

  constructor(
    story: StoryState,
    hero: Drawing,
    /** Worn once it is earned. */
    crown: Drawing | null,
    /** Which chapters can be entered in this build. */
    private open: (chapter: number) => boolean,
    private placeName: (chapter: number) => string,
    private news: MapNews | undefined,
    /** What was drawn for the page of the lock. */
    fish: Drawing | null = null,
  ) {
    this.done = new Set(story.done);
    this.ended = story.ended;
    const next = story.next;
    if (next && /^c\d+detour$/.test(next)) {
      const d = detourNode(Number(next.slice(1, 2)));
      this.nodes.push(d);
      this.current = d;
    } else this.current = this.nodes.find((n) => n.id === next) ?? null;
    this.hero = new Living(hero, this.frames);
    this.hero.size = 92;
    if (crown) crowned(this.hero, crown, this.frames);
    // after the ending the hero stays at the castle
    const last = story.ended ? this.nodes.find((n) => n.id === 'c5boss') : undefined;
    const at =
      this.nodes.find((n) => n.id === news?.from) ?? this.current ?? last ?? (this.nodes[0] as MapNode);
    this.hero.x = at.x - 52;
    this.hero.y = at.y + 26;
    if (fish && this.done.has(POND_PAGE)) {
      // in the open water between two places; a place further on while the hero stands there
      this.pond = new Pond(
        fish,
        this.frames,
        this.current?.x === 675 && this.current.chapter === 2 ? 762 : 587,
      );
      this.pond.here = news?.from !== POND_PAGE;
    }
    const b = this.villain;
    b.x = 800;
    // on top of his castle, horns and all inside the page
    b.y = 58;
    b.rx = 80;
    b.ry = 32;
    b.mood = 'asleep';
    b.belly = '936';
    if (story.ended) {
      // cut down to size: small, tame, and laughing
      b.rx = 56;
      b.ry = 34;
      // sitting on the wall between his towers
      b.y = 82;
      b.mood = 'giggle';
      b.belly = '';
      b.tamed = true;
    }
  }

  enter(stage: Stage): void {
    const scope = stage.scope.child();
    this.scope = scope;
    this.frames.pagePx = stage.pagePixelScale;
    const layers = new RevealLayers(stage, mapArt().props, 12);
    this.layers = layers;
    const fresh = this.news?.from;
    // the story is over: all the colour is back, also in the sky and along the edges, where no page lies
    if (this.ended) layers.set(true);
    layers.restore(
      this.nodes
        .filter((n) => this.done.has(n.id) && n.id !== fresh)
        .map((n) => ({ x: n.x, y: n.y - 22, r: SPOT })),
    );
    void (async () => {
      const from = this.nodes.find((n) => n.id === fresh);
      if (from && this.done.has(from.id)) {
        await scope.wait(350);
        sfx('dab');
        await layers.reveal(scope, from.x, from.y - 22, SPOT, 800);
        if (from.id === POND_PAGE && this.pond) {
          sfx('splash');
          void this.pond.leap(scope);
        }
      }
      const to = this.current;
      if (to && from && to !== from) await this.hero.travel(scope, to.x - 52, to.y + 26, 1.4);
    })();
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

  /** True when the place the story goes on at can be entered in this build. */
  get canGo(): boolean {
    return !!this.current && this.open(this.current.chapter);
  }

  update(dt: number): void {
    this.time += dt;
    this.hero.update(dt);
    this.villain.update(dt);
    this.pond?.update(dt, this.scope);
  }

  /** The fish leaps when it is tapped. The way on is a button above the page. */
  tap(x: number, y: number): void {
    if (this.scope && this.pond?.hit(x, y)) this.pond.poke(this.scope);
  }

  draw(ctx: CanvasRenderingContext2D, stage: Stage): void {
    this.layers?.draw(ctx);
    this.villain.draw(ctx);
    // the road
    ctx.save();
    ctx.strokeStyle = C.ink;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.setLineDash([4, 16]);
    ctx.beginPath();
    const road = this.nodes.filter((n) => !n.detour);
    road.forEach((n, i) => {
      if (i === 0) ctx.moveTo(n.x, n.y);
      else ctx.lineTo(n.x, n.y);
    });
    ctx.stroke();
    ctx.restore();
    for (let c = 1; c <= 5; c++) {
      const y = (ROW_Y[c] as number) - 82;
      const text = this.placeName(c);
      ctx.save();
      ctx.font = `700 30px ${FONT_NUM}`;
      ctx.textAlign = c % 2 === 1 ? 'left' : 'right';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(251,246,232,0.9)';
      const x = c % 2 === 1 ? 26 : 974;
      ctx.strokeText(text, x, y);
      ctx.fillStyle = C.ink;
      ctx.fillText(text, x, y);
      ctx.restore();
    }
    for (const n of this.nodes) this.drawNode(ctx, n);
    this.pond?.draw(ctx, stage.pagePixelScale);
    this.hero.draw(ctx, stage.pagePixelScale);
  }

  private drawNode(ctx: CanvasRenderingContext2D, n: MapNode): void {
    const here = n === this.current;
    // where the story goes on is never ticked off, also when that page was painted before
    const done = this.done.has(n.id) && !here;
    const r = (n.boss ? 42 : n.detour ? 28 : 32) * (here ? 1 + Math.sin(this.time / 260) * 0.07 : 1);
    const colour = CHAPTER_COLOUR[n.chapter] ?? C.green;
    ctx.save();
    ctx.translate(n.x, n.y);
    if (here && this.canGo) {
      ctx.beginPath();
      ctx.arc(0, 0, r + 12 + Math.sin(this.time / 260) * 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,201,60,0.55)';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = done ? colour : here ? C.white : C.paper;
    ctx.globalAlpha = done || here ? 1 : 0.8;
    ctx.fill();
    ctx.lineWidth = done || here ? 4.5 : 3;
    ctx.strokeStyle = done || here ? C.ink : C.pencil;
    if (!done && !here) ctx.setLineDash([7, 7]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (done) {
      ctx.strokeStyle = C.white;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, 0);
      ctx.lineTo(-r * 0.1, r * 0.32);
      ctx.lineTo(r * 0.46, -r * 0.34);
      ctx.stroke();
    } else if (n.boss) {
      // a blot's face: the boss waits here
      ctx.fillStyle = here ? C.violetDark : C.pencil;
      for (const dx of [-0.34, 0.34]) {
        ctx.beginPath();
        ctx.ellipse(dx * r, -r * 0.12, r * 0.16, r * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, r * 0.2, r * 0.3, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (here && !this.canGo) {
      drawText(ctx, '…', 0, -4, { size: 34, weight: 700, color: C.ink });
    } else if (here) {
      ctx.fillStyle = colour;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.26, -r * 0.4);
      ctx.lineTo(r * 0.46, 0);
      ctx.lineTo(-r * 0.26, r * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}
