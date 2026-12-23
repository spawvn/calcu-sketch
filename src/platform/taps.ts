/**
 * Two things a finger does that it does not mean.
 *
 * A double tap lands twice on the same spot. When the first tap turns the page, the second would press whatever
 * the new page has put under the finger: "done" on a drawing that has not been drawn yet, a tile on the map.
 * Such an echo is dropped before anything hears it.
 *
 * And the side of the hand that holds the pencil, resting on the glass, is not a finger pressing a button.
 * The page already ignores it (src/draw/capture.ts); the buttons ask here.
 *
 * The rules are kept apart from the listeners, so they are tested with made-up taps.
 */

/** A second tap this soon after a tap that changed the screen is its echo. Double taps take 100 to 300 ms. */
export const ECHO_MS = 450;
/** …when it lands this close to the first, in points. Two taps of one finger are seldom 20 apart. */
export const ECHO_REACH = 64;
/** A touch wider than this is a palm while a pen is in use: the same number the page goes by. */
export const PALM_WIDTH = 80;
/** A pen is in use from its first contact until this long after its last: as long as the page's own latch. */
export const PEN_NEAR_MS = 60_000;

export interface Tap {
  x: number;
  y: number;
  /** Milliseconds, on any clock that only goes forward. */
  t: number;
}

export class TapGuard {
  /** Goes up whenever the screen changes. */
  private screen = 0;
  private last: (Tap & { screen: number }) | null = null;
  /** When a pen last touched the glass, or null when none has. */
  private lastPen: number | null = null;

  constructor(public echoMs = ECHO_MS) {}

  /** The screen has changed: what is under the finger now is something else. */
  screenChanged(): void {
    this.screen++;
  }

  /**
   * A finger, pen or mouse came down. True when it is the echo of a tap that changed the screen and must be
   * dropped. An echo does not count as a tap itself, so a third tap is judged against the first.
   */
  isEcho(tap: Tap): boolean {
    const l = this.last;
    const echo =
      l !== null &&
      l.screen !== this.screen &&
      tap.t - l.t < this.echoMs &&
      Math.hypot(tap.x - l.x, tap.y - l.y) < ECHO_REACH;
    if (!echo) this.last = { ...tap, screen: this.screen };
    return echo;
  }

  /** A pen touched the glass at `t`: for the next minute a very wide touch is the hand that holds it. */
  sawPen(t: number): void {
    this.lastPen = t;
  }

  /**
   * True for a touch that is the side of a hand, not a fingertip. Only while a pen is in use: somebody who
   * plays with fingers alone, or has put the pen down, can press as flat as they like.
   */
  isPalm(kind: string, width: number, height: number, t: number): boolean {
    if (this.lastPen === null || t - this.lastPen > PEN_NEAR_MS) return false;
    return kind === 'touch' && Math.max(width || 0, height || 0) > PALM_WIDTH;
  }
}

/** The guard of this page. A machine that taps has no echo: the tests switch the rule on where they test it. */
export const taps = new TapGuard(typeof navigator !== 'undefined' && navigator.webdriver ? 0 : ECHO_MS);

/**
 * Listens before anything else does. An echo is stopped here, and so is the click it would become, so neither
 * the buttons, the page nor a scrolling list ever hear of it.
 */
export function watchTaps(target: Window = window): void {
  let dropped: { id: number; until: number } | null = null;
  const stop = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  target.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'pen') taps.sawPen(e.timeStamp);
      if (!taps.isEcho({ x: e.clientX, y: e.clientY, t: e.timeStamp })) {
        // a tap that counts: whatever belonged to a dropped one is over
        dropped = null;
        return;
      }
      dropped = { id: e.pointerId, until: e.timeStamp + 700 };
      stop(e);
    },
    { capture: true },
  );
  // a pen that is writing is in use for as long as it writes
  for (const type of ['pointermove', 'pointerup'] as const)
    target.addEventListener(
      type,
      (e) => {
        if (e.pointerType === 'pen') taps.sawPen(e.timeStamp);
      },
      { capture: true, passive: true },
    );
  for (const type of ['pointerup', 'pointercancel', 'click'] as const) {
    target.addEventListener(
      type,
      (e) => {
        if (!dropped || e.timeStamp > dropped.until) return;
        // the lift and the click that belong to the dropped tap; a click carries no pointer id everywhere
        if (type === 'click' || (e as PointerEvent).pointerId === dropped.id) stop(e);
        if (type === 'click') dropped = null;
      },
      { capture: true },
    );
  }
}
