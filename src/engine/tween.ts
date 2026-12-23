/**
 * Time for everything that moves. A Scope owns tweens, waits and per-frame callbacks and is advanced by
 * the stage, never by the browser clock directly, so a test or the bot can run it as fast as it likes.
 *
 * Act-outs and cutscenes are written as async functions: `await scope.to(...)`, `await scope.wait(...)`.
 * Disposing a scope freezes whatever was waiting on it: those promises never resolve and the script stops.
 */
export type Ease = (t: number) => number;

const c1 = 1.70158;
const c3 = c1 + 1;

export const ease = {
  linear: (t: number) => t,
  inQuad: (t: number) => t * t,
  outQuad: (t: number) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
  inCubic: (t: number) => t * t * t,
  outCubic: (t: number) => 1 - (1 - t) ** 3,
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  /** Winds up a little before going. */
  inBack: (t: number) => c3 * t * t * t - c1 * t * t,
  /** Goes a little too far, then settles. */
  outBack: (t: number) => 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2,
  outElastic: (t: number) =>
    t === 0 ? 0 : t === 1 ? 1 : 2 ** (-10 * t) * Math.sin(((t * 10 - 0.75) * (2 * Math.PI)) / 3) + 1,
  outBounce: (t: number) => {
    const n = 7.5625;
    const d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t - 1.5 / d) ** 2 + 0.75;
    if (t < 2.5 / d) return n * (t - 2.25 / d) ** 2 + 0.9375;
    return n * (t - 2.625 / d) ** 2 + 0.984375;
  },
  /** There and back: 0 → 1 → 0. */
  yoyo: (t: number) => Math.sin(t * Math.PI),
} satisfies Record<string, Ease>;

interface Running {
  /** Advances by dt milliseconds; true when finished. */
  step(dt: number): boolean;
}

type NumericKeys<T> = { [K in keyof T]: T[K] extends number ? K : never }[keyof T];

export class Scope {
  /** Milliseconds this scope has lived. */
  time = 0;
  /** Multiplies time for this scope and its children. Skipping an animation is just a big number here. */
  speed = 1;
  dead = false;
  private running: Running[] = [];
  private tickers = new Set<(dt: number, time: number) => void>();
  private children = new Set<Scope>();
  private parent: Scope | null = null;

  /** Moves numeric properties of `target` to new values over `ms` milliseconds. */
  to<T extends object>(
    target: T,
    props: Partial<Pick<T, NumericKeys<T>>>,
    ms: number,
    e: Ease = ease.outCubic,
  ): Promise<void> {
    if (this.dead) return new Promise(() => {});
    const keys = Object.keys(props) as (keyof T)[];
    const from = keys.map((k) => target[k] as number);
    const to = keys.map((k) => (props as unknown as Record<keyof T, number>)[k]);
    const apply = (k: number) => {
      for (let i = 0; i < keys.length; i++) {
        (target[keys[i] as keyof T] as number) =
          (from[i] as number) + ((to[i] as number) - (from[i] as number)) * k;
      }
    };
    if (ms <= 0) {
      apply(e(1));
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      let t = 0;
      this.running.push({
        step: (dt) => {
          t += dt;
          const k = Math.min(1, t / ms);
          apply(e(k));
          if (k >= 1) {
            resolve();
            return true;
          }
          return false;
        },
      });
    });
  }

  /** Drives `fn` with a value from 0 to 1 over `ms` milliseconds. */
  run(ms: number, fn: (k: number) => void, e: Ease = ease.linear): Promise<void> {
    const o = { k: 0 };
    if (this.dead) return new Promise(() => {});
    if (ms <= 0) {
      fn(e(1));
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.running.push({
        step: (dt) => {
          o.k = Math.min(1, o.k + dt / ms);
          fn(e(o.k));
          if (o.k >= 1) {
            resolve();
            return true;
          }
          return false;
        },
      });
    });
  }

  wait(ms: number): Promise<void> {
    if (this.dead) return new Promise(() => {});
    if (ms <= 0) return Promise.resolve();
    return new Promise((resolve) => {
      let t = 0;
      this.running.push({
        step: (dt) => {
          t += dt;
          if (t >= ms) {
            resolve();
            return true;
          }
          return false;
        },
      });
    });
  }

  /** Calls `fn` every frame while this scope lives. Returns a function that stops it. */
  tick(fn: (dt: number, time: number) => void): () => void {
    this.tickers.add(fn);
    return () => this.tickers.delete(fn);
  }

  /** A scope inside this one: advanced with it, disposed with it, and disposable alone. */
  child(): Scope {
    const s = new Scope();
    s.parent = this;
    this.children.add(s);
    return s;
  }

  update(dt: number): void {
    if (this.dead) return;
    const d = dt * this.speed;
    this.time += d;
    if (this.running.length) {
      // Tweens started by a resolved promise join next frame; iterate over a snapshot.
      const list = this.running;
      this.running = [];
      for (const r of list) if (!r.step(d)) this.running.push(r);
    }
    for (const fn of this.tickers) fn(d, this.time);
    for (const c of this.children) c.update(d);
  }

  /** True while any tween or wait is still going, here or in a child. */
  get busy(): boolean {
    if (this.running.length) return true;
    for (const c of this.children) if (c.busy) return true;
    return false;
  }

  dispose(): void {
    this.dead = true;
    this.running = [];
    this.tickers.clear();
    for (const c of this.children) c.dispose();
    this.children.clear();
    this.parent?.children.delete(this);
    this.parent = null;
  }
}

/** Lets every continuation that is ready to run, run. Used between sub-steps when time runs fast. */
export async function flushMicrotasks(): Promise<void> {
  for (let i = 0; i < 10; i++) await null;
}
