/**
 * Turns raw pointer events into strokes. This is where the hands are sorted out:
 *  - while a pen is down, and for a minute after its last contact, fingers and palms do not draw (the pen latch);
 *  - a palm that landed before the pen is thrown away the moment the pen arrives;
 *  - a cancelled stroke leaves nothing behind;
 *  - fingers and mice get their line width from drawing speed (slow is thick, fast is thin). So does a pen,
 *    until it has shown real pressure; from then on its pressure is used.
 * No canvas in here, so every case is unit-tested with made-up events.
 */
import type { StrokeMark, Tool } from './model';

export type InputKind = 'pen' | 'touch' | 'mouse';

export interface RawSample {
  x: number;
  y: number;
  /** As the device reports it, 0 to 1. */
  pressure: number;
  /** Milliseconds. */
  t: number;
}

export interface LiveStroke {
  id: number;
  kind: InputKind;
  tool: Tool;
  color: number;
  width: number;
  raw: RawSample[];
}

/** Why a touch does not count: a pen is in use, or it is the side of a hand. */
export type Ignored = 'ignored-latch' | 'ignored-palm';
export type DownResult = 'started' | Ignored | 'busy';

/** Samples closer together than this (page units) are dropped: they add weight, not shape. */
const MIN_STEP = 0.8;
/** How far a pen's pressure has to move inside one stroke before it is believed. */
export const PRESSURE_SPREAD = 0.15;
/** A stroke whose pressure moves less than this is flat. */
const FLAT_SPREAD = 0.05;
/** After this many flat strokes in a row, a pen that once showed pressure is treated as having none again. */
export const FLAT_STROKES_BACK = 5;
/** Strokes shorter than this say nothing about pressure either way. */
const MIN_SAMPLES_TO_JUDGE = 6;
/** How long after the pen's last contact fingers stay ignored, in milliseconds. */
export const LATCH_MS = 60_000;
/**
 * A touch wider than this (points on screen) is a palm, not a fingertip. A fingertip is 40 to 60 points wide
 * on an iPad, the side of a hand well over 100. The rule only applies once a pen has been used, so somebody
 * drawing with fingers alone can never lose a line to it.
 */
export const PALM_CONTACT = 80;
/** Drawing speed (page units per millisecond) at which a speed-drawn line is at its thinnest. */
const FAST = 3.2;

const round1 = (v: number) => Math.round(v * 10) / 10;
const round2 = (v: number) => Math.round(v * 100) / 100;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export class StrokeCapture {
  /** True once this pen has shown that its pressure moves. Worth remembering between launches. */
  penHasPressure = false;
  /** The lowest and highest pressure any pen has reported, for the device report. */
  pressureSeen: [number, number] | null = null;
  live: LiveStroke | null = null;
  /** Time of the pen's last contact, or null when the latch is off. Never saved. */
  private lastPen: number | null = null;
  private penDown = false;
  private penUsed = false;
  private flatRun = 0;

  /** True while fingers are being ignored. */
  latched(now: number): boolean {
    if (this.penDown) return true;
    return this.lastPen !== null && now - this.lastPen < LATCH_MS;
  }

  /** The player tapped the pencil badge: fingers draw again at once. */
  releaseLatch(): void {
    this.lastPen = null;
  }

  /**
   * A pointer landed: a pen is noted, and whatever a hand was drawing before it goes. Returns why a touch does
   * not count, or null when it does. A tool that draws no line (the eyes) asks here itself, and reports the
   * lift with `up` or `cancel` as every tool does.
   */
  land(kind: InputKind, t: number, contact = 0): Ignored | null {
    if (kind === 'pen') {
      this.penDown = true;
      this.penUsed = true;
      this.lastPen = t;
      // whatever a hand was drawing is a palm: gone
      if (this.live && this.live.kind !== 'pen') this.live = null;
    } else if (kind === 'touch') {
      if (this.latched(t)) return 'ignored-latch';
      if (this.penUsed && contact > PALM_CONTACT) return 'ignored-palm';
    }
    return null;
  }

  /** A pointer went down. `contact` is how wide the touch is on screen, in points, when the device says so. */
  down(
    id: number,
    kind: InputKind,
    s: RawSample,
    tool: Tool,
    color: number,
    width: number,
    contact = 0,
  ): DownResult {
    const no = this.land(kind, s.t, contact);
    if (no) return no;
    if (this.live) return 'busy'; // one line at a time; a second finger does nothing
    this.live = { id, kind, tool, color, width, raw: [s] };
    this.notePressure(kind, s);
    return 'started';
  }

  /** The pointer moved. `samples` are all the positions since the last event, oldest first. */
  move(id: number, samples: readonly RawSample[]): boolean {
    const l = this.live;
    if (!l || l.id !== id) return false;
    let added = false;
    for (const s of samples) {
      const last = l.raw[l.raw.length - 1] as RawSample;
      if (Math.hypot(s.x - last.x, s.y - last.y) < MIN_STEP) continue;
      l.raw.push(s);
      this.notePressure(l.kind, s);
      added = true;
    }
    if (l.kind === 'pen')
      this.lastPen = (samples[samples.length - 1] as RawSample | undefined)?.t ?? this.lastPen;
    return added;
  }

  /** The pointer lifted. Returns the finished stroke, or null if this pointer was not drawing. */
  up(id: number, kind: InputKind, s?: RawSample): StrokeMark | null {
    if (kind === 'pen') {
      this.penDown = false;
      if (s && this.lastPen !== null) this.lastPen = s.t;
    }
    const l = this.live;
    if (!l || l.id !== id) return null;
    if (s) {
      const last = l.raw[l.raw.length - 1] as RawSample;
      if (Math.hypot(s.x - last.x, s.y - last.y) >= 0.2)
        l.raw.push({ ...s, pressure: s.pressure > 0 ? s.pressure : last.pressure });
    }
    this.live = null;
    if (l.kind === 'pen') this.judge(l);
    return this.finish(l);
  }

  /** The system took the pointer away (a gesture, a palm, a notification). Nothing is kept. */
  cancel(id: number, kind: InputKind): boolean {
    if (kind === 'pen') this.penDown = false;
    if (!this.live || this.live.id !== id) return false;
    this.live = null;
    return true;
  }

  /** The stroke being drawn right now, as it would be stored if it ended here. For the live preview. */
  preview(): StrokeMark | null {
    return this.live ? this.finish(this.live) : null;
  }

  private notePressure(kind: InputKind, s: RawSample): void {
    if (kind !== 'pen') return;
    const seen = this.pressureSeen;
    this.pressureSeen = seen
      ? [Math.min(seen[0], s.pressure), Math.max(seen[1], s.pressure)]
      : [s.pressure, s.pressure];
  }

  /** Looks at a finished pen stroke and decides whether this pen has pressure worth using. */
  private judge(l: LiveStroke): void {
    if (l.raw.length < MIN_SAMPLES_TO_JUDGE) return;
    const spread = spreadOf(l.raw);
    if (spread > PRESSURE_SPREAD) {
      this.penHasPressure = true;
      this.flatRun = 0;
    } else if (spread < FLAT_SPREAD) {
      this.flatRun++;
      if (this.flatRun >= FLAT_STROKES_BACK) this.penHasPressure = false;
    } else {
      this.flatRun = 0;
    }
  }

  private finish(l: LiveStroke): StrokeMark {
    // A stroke that shows a real spread uses it straight away, so the first pressure stroke is not lost.
    const usePressure = l.kind === 'pen' && (this.penHasPressure || spreadOf(l.raw) > PRESSURE_SPREAD);
    const pressures = usePressure ? pressureFromDevice(l.raw) : pressureFromSpeed(l.raw);
    const p: number[] = [];
    for (let i = 0; i < l.raw.length; i++) {
      const s = l.raw[i] as RawSample;
      p.push(round1(s.x), round1(s.y), round2(pressures[i] as number));
    }
    return { k: 's', tool: l.tool, c: l.color, w: l.width, p };
  }
}

function spreadOf(raw: readonly RawSample[]): number {
  let lo = 1;
  let hi = 0;
  // the first and last samples of a stroke are the pen landing and lifting: they dip whatever the pen
  for (let i = 1; i < raw.length - 1; i++) {
    const p = (raw[i] as RawSample).pressure;
    if (p < lo) lo = p;
    if (p > hi) hi = p;
  }
  return hi > lo ? hi - lo : 0;
}

/** A pen that reports pressure: used nearly as it comes, lifted a little so a light touch still leaves a line. */
export function pressureFromDevice(raw: readonly RawSample[]): number[] {
  let last = 0.5;
  return raw.map((s) => {
    if (s.pressure > 0) last = s.pressure;
    return clamp(0.12 + 0.88 * last ** 0.8, 0.05, 1);
  });
}

/** No pressure to read: slow lines come out thick and fast lines thin, like a brush pen. */
export function pressureFromSpeed(raw: readonly RawSample[]): number[] {
  const out: number[] = [];
  let smooth = 0.55;
  for (let i = 0; i < raw.length; i++) {
    const s = raw[i] as RawSample;
    if (i > 0) {
      const q = raw[i - 1] as RawSample;
      const dt = Math.max(1, s.t - q.t);
      const v = Math.hypot(s.x - q.x, s.y - q.y) / dt;
      const target = clamp(1 - v / FAST, 0.2, 1);
      smooth += (target - smooth) * 0.3;
    }
    out.push(smooth);
  }
  return out;
}
