import { describe, expect, it } from 'vitest';
import { AwakeClock } from '../../src/platform/awake';
import { ECHO_MS, ECHO_REACH, PALM_WIDTH, PEN_NEAR_MS, TapGuard } from '../../src/platform/taps';

describe('the echo of a double tap', () => {
  it('is dropped when the first tap changed the screen and the second lands on the same spot', () => {
    const g = new TapGuard();
    expect(g.isEcho({ x: 500, y: 700, t: 1000 })).toBe(false);
    g.screenChanged();
    expect(g.isEcho({ x: 506, y: 695, t: 1180 })).toBe(true);
    // a third tap is judged against the first, not against the echo: by then the finger means it
    expect(g.isEcho({ x: 506, y: 695, t: 1000 + ECHO_MS })).toBe(false);
  });

  it('never drops a tap on the screen it was meant for', () => {
    const g = new TapGuard();
    // two quick taps on one key of the numpad: 11
    expect(g.isEcho({ x: 300, y: 300, t: 0 })).toBe(false);
    expect(g.isEcho({ x: 300, y: 300, t: 90 })).toBe(false);
    // the screen changes, and the next tap is somewhere else
    g.screenChanged();
    expect(g.isEcho({ x: 300 + ECHO_REACH, y: 300, t: 200 })).toBe(false);
    // or on the same spot, later
    g.screenChanged();
    expect(g.isEcho({ x: 300 + ECHO_REACH, y: 300, t: 200 + ECHO_MS })).toBe(false);
  });

  it('a screen that changes twice between two taps is still another screen', () => {
    const g = new TapGuard();
    g.isEcho({ x: 10, y: 10, t: 0 });
    g.screenChanged();
    g.screenChanged();
    expect(g.isEcho({ x: 10, y: 10, t: 100 })).toBe(true);
  });

  it('can be switched off, for a machine that taps faster than any finger', () => {
    const g = new TapGuard(0);
    g.isEcho({ x: 10, y: 10, t: 0 });
    g.screenChanged();
    expect(g.isEcho({ x: 10, y: 10, t: 1 })).toBe(false);
  });
});

describe('the hand that holds the pencil', () => {
  it('presses no button while the pencil is in use, and is an ordinary touch otherwise', () => {
    const g = new TapGuard();
    expect(g.isPalm('touch', 140, 90, 1000)).toBe(false);
    g.sawPen(2000);
    expect(g.isPalm('touch', 140, 90, 2100)).toBe(true);
    expect(g.isPalm('touch', 60, PALM_WIDTH + 1, 2100)).toBe(true);
    // a fingertip, the pen itself and a mouse still press
    expect(g.isPalm('touch', 48, 52, 2100)).toBe(false);
    expect(g.isPalm('touch', PALM_WIDTH, PALM_WIDTH, 2100)).toBe(false);
    expect(g.isPalm('pen', 200, 200, 2100)).toBe(false);
    expect(g.isPalm('mouse', 200, 200, 2100)).toBe(false);
    // a browser that reports no size
    expect(g.isPalm('touch', Number.NaN, 0, 2100)).toBe(false);
    // the pencil has been put down for a while: a thumb pressed flat is a thumb again
    expect(g.isPalm('touch', 140, 90, 2000 + PEN_NEAR_MS)).toBe(true);
    expect(g.isPalm('touch', 140, 90, 2001 + PEN_NEAR_MS)).toBe(false);
    // and it is picked up again
    g.sawPen(100_000);
    expect(g.isPalm('touch', 140, 90, 100_500)).toBe(true);
  });
});

describe('the clock that stands still while the game is out of sight', () => {
  it('leaves out the time away', () => {
    const c = new AwakeClock();
    expect(c.read(1000)).toBe(1000);
    c.hide(1500);
    // while away it stands still
    expect(c.read(9000)).toBe(1500);
    c.show(61_500);
    expect(c.read(61_500)).toBe(1500);
    expect(c.read(62_000)).toBe(2000);
    // away a second time
    c.hide(62_000);
    c.hide(70_000);
    c.show(80_000);
    expect(c.read(80_500)).toBe(2500);
    // coming back twice changes nothing
    c.show(90_000);
    expect(c.read(90_000)).toBe(12_000);
  });

  it('never runs backwards', () => {
    const c = new AwakeClock();
    let last = 0;
    const at = [0, 10, 20, 30, 40, 50, 60];
    for (const [i, now] of at.entries()) {
      if (i === 2) c.hide(now);
      if (i === 4) c.show(now);
      expect(c.read(now)).toBeGreaterThanOrEqual(last);
      last = c.read(now);
    }
  });
});
