/**
 * A clock that stands still while the game is out of sight. What is measured with it (how long an answer
 * took, how long a sum was acted out) does not grow while the iPad lies in a bag.
 */
export class AwakeClock {
  private away = 0;
  private since: number | null = null;

  /** The game went out of sight at `now`. */
  hide(now: number): void {
    if (this.since === null) this.since = now;
  }

  /** The game came back at `now`. */
  show(now: number): void {
    if (this.since === null) return;
    this.away += Math.max(0, now - this.since);
    this.since = null;
  }

  /** Milliseconds in sight, counted on the clock that `now` comes from. */
  read(now: number): number {
    return now - this.away - (this.since === null ? 0 : Math.max(0, now - this.since));
  }
}

const clock = new AwakeClock();

if (typeof document !== 'undefined') {
  if (document.hidden) clock.hide(performance.now());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clock.hide(performance.now());
    else clock.show(performance.now());
  });
}

/** Like `performance.now()`, without the time the game was out of sight. */
export const awakeNow = (): number => clock.read(performance.now());
