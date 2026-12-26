/**
 * The drawing studio: the whole page is the drawing surface.
 * The picture lives in two page-sized layers (marker under ink) that are only repainted when something
 * changes; the line being drawn right now is painted on top every frame, so drawing stays quick.
 */
import { signal } from '@preact/signals';
import { PAGE_H, PAGE_W } from '../core/layout';
import { StrokeCapture } from '../draw/capture';
import { doodleFor, lookOf } from '../draw/doodles';
import { FrameCache, Living } from '../draw/living';
import {
  addMark,
  bounds,
  canRedo,
  canUndo,
  clear,
  type Drawing,
  type EyeMark,
  isEmpty,
  type MoveStyle,
  PALETTE,
  redo,
  type SizeIndex,
  type StrokeMark,
  TOOL_SIZES,
  type Tool,
  undo,
  visibleMarks,
} from '../draw/model';
import { isPuppet, MANNEQUIN, type Part } from '../draw/puppet';
import {
  drawEye,
  eyesOf,
  MARKER_ALPHA,
  outline,
  paintMarks,
  paintPartial,
  paintStroke,
  tracePolygon,
} from '../draw/render';
import type { PagePointer, Scene, Stage } from '../engine/stage';
import type { Scope } from '../engine/tween';

type Layer = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D };

export type StudioTool = Tool | 'eye';

const EYE_DEFAULT = 30;

export class StudioScene implements Scene {
  readonly capture = new StrokeCapture();
  readonly tool = signal<StudioTool>('pen');
  readonly colour = signal(0);
  readonly size = signal<SizeIndex>(1);
  /** Goes up whenever the picture changes, so buttons can check what is possible. */
  readonly changed = signal(0);
  /** True while fingers are ignored because a pen is in use. */
  readonly latched = signal(false);
  /** Goes up every time a finger tried to draw and was ignored. */
  readonly ignored = signal(0);
  /** True while the page is showing something off (a doodle drawing itself, a creature trying its walk). */
  readonly busy = signal(false);
  /**
   * The puppet workshop: a faint mannequin on the page, and arms and legs drawn as parts of their own, so
   * the drawing walks and waves from real joints (src/draw/puppet.ts).
   */
  readonly puppet = signal(false);
  /** The part that is being drawn while the workshop is open. */
  readonly part = signal<Part>('body');

  private scope: Scope | null = null;
  private ink: Layer | null = null;
  private marker: Layer | null = null;
  private liveEye: (EyeMark & { id: number; kind: PagePointer['kind']; x0: number; y0: number }) | null =
    null;
  private replay: number | null = null;
  private sprite: Living | null = null;
  private frames = new FrameCache();

  /** The drawing as it was when the page was opened: what the arrow back leaves behind. */
  private opened: Drawing;

  constructor(
    public drawing: Drawing,
    private save: (d: Drawing) => void,
    penHasPressure = false,
    private onPen: (hasPressure: boolean) => void = () => {},
  ) {
    this.capture.penHasPressure = penHasPressure;
    this.opened = structuredClone(drawing);
    // a drawing that is a puppet already opens with its workshop
    this.puppet.value = isPuppet(visibleMarks(drawing));
  }

  get canUndo(): boolean {
    return canUndo(this.drawing);
  }

  get canRedo(): boolean {
    return canRedo(this.drawing);
  }

  get empty(): boolean {
    return isEmpty(this.drawing);
  }

  /** True when the picture, or how it moves, is not what it was when the page was opened. */
  get altered(): boolean {
    const { marks, move } = this.opened;
    return this.drawing.move !== move || JSON.stringify(this.drawing.marks) !== JSON.stringify(marks);
  }

  /** Puts the drawing back as it was when the page was opened, with what could be undone and redone then. */
  putBack(): void {
    this.dropLive();
    if (this.drawing.rev === this.opened.rev) return;
    // the number goes on: a picture kept under a number is never shown for another drawing
    this.drawing = { ...structuredClone(this.opened), rev: this.drawing.rev + 1 };
    this.surprised = null;
    this.rebuild();
    this.touched();
  }

  /** Where the marks of the last surprise sit in the drawing, for the next one to take their place. */
  private surprised: { start: number; end: number } | null = null;
  /** What the last surprise looked like, so the next one is another. */
  private lastLook = '';

  /** "Surprise me" never draws over the player's own work: only on an empty page, or over another surprise. */
  get canSurprise(): boolean {
    return this.empty || this.drawing.builtin;
  }

  enter(stage: Stage): void {
    this.scope = stage.scope.child();
    this.relayout(stage);
  }

  exit(): void {
    this.scope?.dispose();
    this.scope = null;
    for (const l of [this.ink, this.marker]) {
      if (!l) continue;
      l.canvas.width = 0;
      l.canvas.height = 0;
    }
    this.ink = null;
    this.marker = null;
    this.frames.clear();
  }

  relayout(stage: Stage): void {
    this.ink = stage.makePageLayer();
    this.marker = stage.makePageLayer();
    this.frames.pagePx = stage.pagePixelScale;
    this.frames.clear();
    this.rebuild();
  }

  private wipe(): void {
    for (const l of [this.ink, this.marker]) {
      if (!l) continue;
      l.ctx.save();
      l.ctx.setTransform(1, 0, 0, 1, 0, 0);
      l.ctx.clearRect(0, 0, l.canvas.width, l.canvas.height);
      l.ctx.restore();
    }
  }

  /** Repaints both layers from the marks. Needed after undo, redo, clear, and a rubbed-out line that was cancelled. */
  private rebuild(): void {
    if (!this.ink || !this.marker) return;
    this.wipe();
    paintMarks(visibleMarks(this.drawing), this.ink.ctx, this.marker.ctx);
  }

  private touched(): void {
    this.save(this.drawing);
    this.changed.value++;
  }

  // ---------- input ----------

  pointer(ev: PagePointer): void {
    const line = this.capture.live;
    if (ev.type !== 'down' && line?.id === ev.id) {
      // A line in the making belongs to the pointer that draws it. Whatever the other hand switched on
      // meanwhile, that pointer's moves and its lift still reach the line, with the tool it began with:
      // a line that never ends would let no new one begin.
      this.strokePointer(ev, line.tool);
    } else if (ev.type !== 'down' && this.liveEye?.id === ev.id) this.eyePointer(ev);
    else if (ev.type === 'up' || ev.type === 'cancel') {
      // a pen that lifts is up, also when it was drawing nothing: the latch must not think it is still down
      if (ev.type === 'up') this.capture.up(ev.id, ev.kind);
      else this.capture.cancel(ev.id, ev.kind);
    } else if (!this.busy.value) {
      const tool = this.tool.value;
      if (tool === 'eye') this.eyePointer(ev);
      else this.strokePointer(ev, tool);
    }
    this.latched.value = this.capture.latched(ev.t);
  }

  /** A show begins: whatever was being drawn at that moment is let go, and nothing of it is kept. */
  private dropLive(): void {
    const line = this.capture.live;
    if (line) {
      this.capture.cancel(line.id, line.kind);
      if (line.tool === 'eraser') this.rebuild();
    }
    this.liveEye = null;
  }

  update(dt: number): void {
    // the latch runs out by itself a minute after the pen was last used
    if (this.latched.value && !this.capture.latched(performance.now())) this.latched.value = false;
    this.sprite?.update(dt);
  }

  /** The player tapped the pencil badge: fingers may draw again. */
  releaseLatch(): void {
    this.capture.releaseLatch();
    this.latched.value = false;
  }

  private strokePointer(ev: PagePointer, tool: Tool): void {
    const c = this.capture;
    if (ev.type === 'down') {
      if (!ev.inPage) return;
      const hadLive = c.live;
      const res = c.down(
        ev.id,
        ev.kind,
        ev,
        tool,
        this.colour.value,
        TOOL_SIZES[tool][this.size.value],
        ev.contact,
      );
      if (res === 'ignored-latch') this.ignored.value++;
      // a palm was rubbing out when the pen arrived: put back what it rubbed
      if (hadLive && hadLive !== c.live && hadLive.tool === 'eraser') this.rebuild();
    } else if (ev.type === 'move') {
      if (c.move(ev.id, ev.samples) && c.live?.tool === 'eraser') this.rubLive();
    } else if (ev.type === 'up') {
      const hadPressure = c.penHasPressure;
      const mark = c.up(ev.id, ev.kind, ev);
      if (mark) this.commit(mark);
      if (c.penHasPressure !== hadPressure) this.onPen(c.penHasPressure);
    } else if (c.live?.id === ev.id) {
      const wasEraser = c.live.tool === 'eraser';
      c.cancel(ev.id, ev.kind);
      if (wasEraser) this.rebuild();
    } else c.cancel(ev.id, ev.kind);
  }

  private rubLive(): void {
    const pv = this.capture.preview();
    if (pv && this.ink && this.marker) paintStroke(pv, this.ink.ctx, this.marker.ctx);
  }

  private commit(mark: StrokeMark): void {
    // in the puppet workshop a line belongs to the part that is being drawn; the eraser rubs out any of them
    const part = this.part.value;
    if (this.puppet.value && part !== 'body' && mark.tool !== 'eraser') mark.limb = part;
    addMark(this.drawing, mark, Date.now());
    if (this.ink && this.marker) paintStroke(mark, this.ink.ctx, this.marker.ctx);
    this.touched();
  }

  private eyePointer(ev: PagePointer): void {
    if (ev.type === 'down') {
      if (!ev.inPage) return;
      const line = this.capture.live;
      const no = this.capture.land(ev.kind, ev.t, ev.contact);
      if (no === 'ignored-latch') this.ignored.value++;
      if (no) return;
      // a palm was rubbing out when the pen arrived: put back what it rubbed
      if (line && !this.capture.live && line.tool === 'eraser') this.rebuild();
      // one eye at a time; but an eye under a hand that landed before the pen makes way for the pen's
      if (this.liveEye && (ev.kind !== 'pen' || this.liveEye.kind === 'pen')) return;
      this.liveEye = {
        k: 'e',
        id: ev.id,
        kind: ev.kind,
        x: ev.x,
        y: ev.y,
        x0: ev.x,
        y0: ev.y,
        r: EYE_DEFAULT,
      };
    } else if (this.liveEye && this.liveEye.id === ev.id) {
      const e = this.liveEye;
      if (ev.type === 'up') this.capture.up(ev.id, ev.kind, ev);
      else if (ev.type === 'cancel') this.capture.cancel(ev.id, ev.kind);
      if (ev.type === 'move' || ev.type === 'up') {
        const d = Math.hypot(ev.x - e.x0, ev.y - e.y0);
        e.r = d > 16 ? Math.max(14, Math.min(150, d)) : EYE_DEFAULT;
      }
      if (ev.type === 'up') {
        addMark(
          this.drawing,
          { k: 'e', x: Math.round(e.x), y: Math.round(e.y), r: Math.round(e.r) },
          Date.now(),
        );
        this.liveEye = null;
        this.touched();
      } else if (ev.type === 'cancel') this.liveEye = null;
    }
  }

  // ---------- buttons ----------

  undo(): void {
    if (this.busy.value || !undo(this.drawing, Date.now())) return;
    this.rebuild();
    this.touched();
  }

  redo(): void {
    if (this.busy.value || !redo(this.drawing, Date.now())) return;
    this.rebuild();
    this.touched();
  }

  clear(): void {
    if (this.busy.value || !clear(this.drawing, Date.now())) return;
    this.rebuild();
    this.touched();
  }

  /** Puts a ready-made doodle of what the prompt asks for on the page, which draws itself. */
  async surprise(seed?: number | string): Promise<void> {
    const scope = this.scope;
    if (this.busy.value || !scope || !this.canSurprise) return;
    const d = this.drawing;
    // what the page asks for: a boat for the boat, a key for the key, and one of its looks at each tap;
    // a creature where nothing in particular is asked (the helper, a free page, a monster)
    const any = () => Math.floor(Math.random() * 1e9);
    let doodle = doodleFor(d.id, seed ?? any(), true);
    // not the same look twice in a row: a tap that seems to do nothing is no surprise
    if (seed === undefined)
      for (let i = 0; i < 8 && lookOf(doodle) === this.lastLook; i++) doodle = doodleFor(d.id, any(), true);
    this.lastLook = lookOf(doodle);
    const now = Date.now();
    // A surprise never takes the player's marks away: what was on the page is wiped by a mark like any
    // other, so undo walks back through it. Only the doodle of the surprise just before, with nothing done
    // since, is taken back: tapping the button twenty times must not leave twenty doodles in the drawing.
    const last = this.surprised;
    if (last && d.builtin && d.marks.length === last.end) d.marks.length = last.start;
    const start = d.marks.length;
    if (d.marks.length > 0) clear(d, now);
    for (const m of doodle.marks) addMark(d, m, now);
    d.move = doodle.move;
    d.builtin = true;
    this.surprised = { start, end: d.marks.length };
    this.touched();
    this.dropLive();
    this.busy.value = true;
    this.replay = 0;
    await scope.run(1300, (k) => {
      this.replay = k;
    });
    this.replay = null;
    this.rebuild();
    this.busy.value = false;
  }

  /** Sets how the creature moves and lets it show it, once, on the page. */
  async setMove(style: MoveStyle): Promise<void> {
    if (this.busy.value || !this.scope) return;
    const keep = this.drawing.builtin;
    this.drawing.move = style;
    this.drawing.rev++;
    this.drawing.updated = Date.now();
    this.drawing.builtin = keep;
    this.touched();
    await this.showOff(false);
  }

  /** Opens or closes the puppet workshop. A puppet shows what it can do when the workshop closes. */
  async setPuppet(on: boolean): Promise<void> {
    if (this.busy.value || this.puppet.value === on) return;
    this.puppet.value = on;
    this.part.value = 'body';
    if (!on && isPuppet(visibleMarks(this.drawing))) await this.showOff(true);
  }

  /** The drawing walks a little way and back on the page; a puppet also throws its arms up on the way. */
  private async showOff(wave: boolean): Promise<void> {
    const scope = this.scope;
    if (this.busy.value || !scope) return;
    const b = bounds(this.drawing);
    if (!b) return;
    const sprite = new Living(this.drawing, this.frames);
    sprite.size = Math.max(b.w, b.h);
    sprite.x = b.x + b.w / 2;
    sprite.y = b.y + b.h;
    const home = { x: sprite.x, y: sprite.y };
    this.sprite = sprite;
    this.dropLive();
    this.busy.value = true;
    // a short walk to whichever side has more room, and back
    const right = PAGE_W - (b.x + b.w);
    const dir = right >= b.x ? 1 : -1;
    const room = Math.min(220, Math.max(70, (dir > 0 ? right : b.x) - 16));
    await sprite.travel(scope, home.x + dir * room, home.y);
    if (wave) await sprite.wave(scope);
    else await scope.wait(140);
    await sprite.travel(scope, home.x, home.y);
    sprite.facing = 1;
    await scope.wait(60);
    this.sprite = null;
    this.busy.value = false;
  }

  // ---------- painting ----------

  draw(ctx: CanvasRenderingContext2D, stage: Stage): void {
    if (!this.ink || !this.marker) return;
    if (this.sprite) {
      this.sprite.draw(ctx, stage.pagePixelScale);
      return;
    }
    const marks = visibleMarks(this.drawing);
    if (this.replay !== null) {
      this.wipe();
      const { eyes } = paintPartial(marks, this.ink.ctx, this.marker.ctx, this.replay);
      this.blit(ctx);
      const all = eyesOf(marks);
      for (let i = 0; i < eyes && i < all.length; i++) drawEye(ctx, all[i] as EyeMark);
      return;
    }
    if (this.puppet.value) this.mannequin(ctx);
    const pv = this.capture.preview();
    ctx.save();
    ctx.globalAlpha = MARKER_ALPHA;
    ctx.drawImage(this.marker.canvas, 0, 0, PAGE_W, PAGE_H);
    if (pv && pv.tool === 'marker') this.fillLive(ctx, pv);
    ctx.restore();
    ctx.drawImage(this.ink.canvas, 0, 0, PAGE_W, PAGE_H);
    if (pv && pv.tool === 'pen') this.fillLive(ctx, pv);
    for (const e of eyesOf(marks)) drawEye(ctx, e);
    if (this.liveEye) drawEye(ctx, this.liveEye);
  }

  /** The mannequin of the puppet workshop, in faint blue pencil under the drawing. It is never part of it. */
  private mannequin(ctx: CanvasRenderingContext2D): void {
    const m = MANNEQUIN;
    const part = this.part.value;
    const faint = 'rgba(86, 134, 204, 0.3)';
    const strong = 'rgba(63, 111, 224, 0.8)';
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // arms and legs: a soft band from the joint to where a hand or a foot would be
    for (const limb of ['legL', 'legR', 'armL', 'armR'] as const) {
      const on = part === limb;
      const j = m.joints[limb];
      const e = m.ends[limb];
      ctx.setLineDash([]);
      ctx.strokeStyle = on ? 'rgba(63, 111, 224, 0.2)' : 'rgba(86, 134, 204, 0.1)';
      ctx.lineWidth = 58;
      ctx.beginPath();
      ctx.moveTo(j.x, j.y);
      ctx.lineTo(e.x, e.y);
      ctx.stroke();
      ctx.fillStyle = on ? strong : faint;
      ctx.beginPath();
      ctx.arc(j.x, j.y, on ? 11 : 8, 0, Math.PI * 2);
      ctx.fill();
    }
    // head and body: a dashed outline
    const on = part === 'body';
    ctx.strokeStyle = on ? strong : faint;
    ctx.lineWidth = on ? 5 : 4;
    ctx.setLineDash([14, 14]);
    ctx.beginPath();
    ctx.arc(m.head.x, m.head.y, m.head.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(m.body.x, m.body.y, m.body.rx, m.body.ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private blit(ctx: CanvasRenderingContext2D): void {
    if (!this.ink || !this.marker) return;
    ctx.save();
    ctx.globalAlpha = MARKER_ALPHA;
    ctx.drawImage(this.marker.canvas, 0, 0, PAGE_W, PAGE_H);
    ctx.restore();
    ctx.drawImage(this.ink.canvas, 0, 0, PAGE_W, PAGE_H);
  }

  private fillLive(ctx: CanvasRenderingContext2D, pv: StrokeMark): void {
    const pts = outline(pv);
    if (pts.length < 3) return;
    ctx.fillStyle = PALETTE[pv.c] ?? PALETTE[0];
    ctx.beginPath();
    tracePolygon(ctx, pts);
    ctx.fill();
  }
}
