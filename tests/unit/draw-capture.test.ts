import { describe, expect, it } from 'vitest';
import { FLAT_STROKES_BACK, LATCH_MS, type RawSample, StrokeCapture } from '../../src/draw/capture';
import type { StrokeMark } from '../../src/draw/model';

/** A straight line of `n` samples, 4 ms apart, with the pressure given by `pressure(i)`. */
const line = (n: number, pressure: (i: number) => number, t0 = 0, step = 6): RawSample[] =>
  Array.from({ length: n }, (_, i) => ({ x: 100 + i * step, y: 200, pressure: pressure(i), t: t0 + i * 4 }));

function draw(c: StrokeCapture, kind: 'pen' | 'touch' | 'mouse', samples: RawSample[], id = 1, contact = 0) {
  const first = samples[0] as RawSample;
  const res = c.down(id, kind, first, 'pen', 0, 9, contact);
  c.move(id, samples.slice(1));
  const mark = c.up(id, kind, samples[samples.length - 1]);
  return { res, mark };
}

const widths = (m: StrokeMark) => m.p.filter((_, i) => i % 3 === 2);
const spread = (m: StrokeMark) => Math.max(...widths(m)) - Math.min(...widths(m));

describe('stroke capture: what becomes a stroke', () => {
  it('stores points in page units as x, y, pressure triples', () => {
    const c = new StrokeCapture();
    const { res, mark } = draw(
      c,
      'touch',
      line(20, () => 0),
    );
    expect(res).toBe('started');
    expect(mark).not.toBeNull();
    expect((mark as StrokeMark).p.length % 3).toBe(0);
    expect((mark as StrokeMark).p.length).toBe(60);
    expect((mark as StrokeMark).p[0]).toBe(100);
  });

  it('drops samples that barely move', () => {
    const c = new StrokeCapture();
    c.down(1, 'mouse', { x: 0, y: 0, pressure: 0.5, t: 0 }, 'pen', 0, 9);
    c.move(1, [
      { x: 0.2, y: 0, pressure: 0.5, t: 4 },
      { x: 0.4, y: 0, pressure: 0.5, t: 8 },
      { x: 5, y: 0, pressure: 0.5, t: 12 },
    ]);
    expect(c.live?.raw.length).toBe(2);
  });

  it('a cancelled stroke leaves nothing behind', () => {
    const c = new StrokeCapture();
    c.down(1, 'touch', { x: 0, y: 0, pressure: 0, t: 0 }, 'pen', 0, 9);
    c.move(
      1,
      line(10, () => 0),
    );
    expect(c.cancel(1, 'touch')).toBe(true);
    expect(c.live).toBeNull();
    expect(c.up(1, 'touch')).toBeNull();
  });

  it('draws one line at a time: a second finger does nothing', () => {
    const c = new StrokeCapture();
    expect(c.down(1, 'touch', { x: 0, y: 0, pressure: 0, t: 0 }, 'pen', 0, 9)).toBe('started');
    expect(c.down(2, 'touch', { x: 50, y: 50, pressure: 0, t: 5 }, 'pen', 0, 9)).toBe('busy');
    expect(c.up(2, 'touch')).toBeNull();
    expect(c.up(1, 'touch', { x: 30, y: 0, pressure: 0, t: 40 })).not.toBeNull();
  });
});

describe('stroke capture: line width', () => {
  it('a finger gets its width from speed: slow is thick, fast is thin', () => {
    const slow = draw(
      new StrokeCapture(),
      'touch',
      line(40, () => 0, 0, 1),
    ).mark as StrokeMark;
    const fast = draw(
      new StrokeCapture(),
      'touch',
      line(40, () => 0, 0, 14),
    ).mark as StrokeMark;
    const mean = (m: StrokeMark) => widths(m).reduce((a, b) => a + b, 0) / widths(m).length;
    expect(mean(slow)).toBeGreaterThan(mean(fast) + 0.2);
  });

  for (const fixed of [0, 0.5, 1]) {
    it(`a pen whose pressure is always ${fixed} is drawn by speed`, () => {
      const c = new StrokeCapture();
      const byPen = draw(
        c,
        'pen',
        line(40, () => fixed),
      ).mark as StrokeMark;
      const byFinger = draw(
        new StrokeCapture(),
        'touch',
        line(40, () => 0),
      ).mark as StrokeMark;
      expect(c.penHasPressure).toBe(false);
      expect(widths(byPen)).toEqual(widths(byFinger));
    });
  }

  it('a pen that trembles by a hundredth around 0.5 is still drawn by speed', () => {
    const c = new StrokeCapture();
    const m = draw(
      c,
      'pen',
      line(40, (i) => 0.5 + (i % 2 ? 0.01 : -0.01)),
    ).mark as StrokeMark;
    expect(c.penHasPressure).toBe(false);
    expect(widths(m)).toEqual(
      widths(
        draw(
          new StrokeCapture(),
          'touch',
          line(40, () => 0),
        ).mark as StrokeMark,
      ),
    );
  });

  it('a pen with a real pressure ramp is drawn by pressure, from that very stroke', () => {
    const c = new StrokeCapture();
    const m = draw(
      c,
      'pen',
      line(40, (i) => 0.1 + (0.8 * i) / 39),
    ).mark as StrokeMark;
    expect(c.penHasPressure).toBe(true);
    const w = widths(m);
    expect(w[w.length - 2] as number).toBeGreaterThan((w[1] as number) + 0.4);
    expect(spread(m)).toBeGreaterThan(0.4);
    expect(c.pressureSeen?.[0]).toBeCloseTo(0.1, 5);
  });

  it('a mouse never draws by pressure, whatever it reports', () => {
    const m = draw(
      new StrokeCapture(),
      'mouse',
      line(40, (i) => i / 39),
    ).mark as StrokeMark;
    expect(widths(m)).toEqual(
      widths(
        draw(
          new StrokeCapture(),
          'touch',
          line(40, () => 0),
        ).mark as StrokeMark,
      ),
    );
  });

  it('a pen that showed pressure and then draws flat strokes goes back to speed', () => {
    const c = new StrokeCapture();
    draw(
      c,
      'pen',
      line(40, (i) => 0.1 + (0.8 * i) / 39),
    );
    expect(c.penHasPressure).toBe(true);
    for (let i = 0; i < FLAT_STROKES_BACK - 1; i++)
      draw(
        c,
        'pen',
        line(40, () => 0.5, 1000 * (i + 1)),
      );
    expect(c.penHasPressure).toBe(true);
    draw(
      c,
      'pen',
      line(40, () => 0.5, 9000),
    );
    expect(c.penHasPressure).toBe(false);
  });

  it('short dabs say nothing about pressure', () => {
    const c = new StrokeCapture();
    draw(
      c,
      'pen',
      line(40, (i) => 0.1 + (0.8 * i) / 39),
    );
    for (let i = 0; i < 10; i++)
      draw(
        c,
        'pen',
        line(3, () => 0.5, 1000 * (i + 1)),
      );
    expect(c.penHasPressure).toBe(true);
  });
});

describe('stroke capture: pens, fingers and palms', () => {
  it('a palm that landed before the pen is thrown away when the pen arrives', () => {
    const c = new StrokeCapture();
    expect(c.down(7, 'touch', { x: 600, y: 700, pressure: 0, t: 0 }, 'pen', 0, 9)).toBe('started');
    c.move(7, [{ x: 610, y: 705, pressure: 0, t: 10 }]);
    expect(c.down(8, 'pen', { x: 100, y: 100, pressure: 0.4, t: 20 }, 'pen', 0, 9)).toBe('started');
    expect(c.live?.kind).toBe('pen');
    c.move(
      8,
      line(10, () => 0.4, 24),
    );
    expect(c.up(7, 'touch')).toBeNull();
    expect(c.up(8, 'pen')).not.toBeNull();
  });

  it('once a pen has been used, a wide touch is a palm and never draws', () => {
    const c = new StrokeCapture();
    draw(
      c,
      'pen',
      line(10, () => 0.5, 1000),
    );
    c.releaseLatch();
    expect(c.down(1, 'touch', { x: 0, y: 0, pressure: 0, t: 2000 }, 'pen', 0, 9, 120)).toBe('ignored-palm');
    expect(c.live).toBeNull();
    // a fingertip still draws
    expect(c.down(2, 'touch', { x: 0, y: 0, pressure: 0, t: 2100 }, 'pen', 0, 9, 50)).toBe('started');
  });

  it('with no pen about, even a flat thumb draws', () => {
    const c = new StrokeCapture();
    expect(c.down(1, 'touch', { x: 0, y: 0, pressure: 0, t: 0 }, 'pen', 0, 9, 120)).toBe('started');
  });

  it('while the pen is down, a finger does not draw', () => {
    const c = new StrokeCapture();
    c.down(1, 'pen', { x: 0, y: 0, pressure: 0.5, t: 0 }, 'pen', 0, 9);
    expect(c.latched(5)).toBe(true);
    expect(c.down(2, 'touch', { x: 300, y: 300, pressure: 0, t: 5 }, 'pen', 0, 9)).toBe('ignored-latch');
  });

  it('a finger inside the minute after the pen is ignored; after it, it draws', () => {
    const c = new StrokeCapture();
    draw(
      c,
      'pen',
      line(10, () => 0.5, 1000),
    );
    const lifted = 1000 + 9 * 4;
    expect(c.latched(lifted + 1000)).toBe(true);
    expect(c.down(2, 'touch', { x: 300, y: 300, pressure: 0, t: lifted + LATCH_MS - 1 }, 'pen', 0, 9)).toBe(
      'ignored-latch',
    );
    expect(c.latched(lifted + LATCH_MS + 1)).toBe(false);
    expect(c.down(3, 'touch', { x: 300, y: 300, pressure: 0, t: lifted + LATCH_MS + 1 }, 'pen', 0, 9)).toBe(
      'started',
    );
  });

  it('a tap on the badge lets fingers draw at once', () => {
    const c = new StrokeCapture();
    draw(
      c,
      'pen',
      line(10, () => 0.5, 1000),
    );
    expect(c.latched(1100)).toBe(true);
    c.releaseLatch();
    expect(c.latched(1100)).toBe(false);
    expect(c.down(2, 'touch', { x: 300, y: 300, pressure: 0, t: 1200 }, 'pen', 0, 9)).toBe('started');
  });

  it('a mouse is never latched out', () => {
    const c = new StrokeCapture();
    draw(
      c,
      'pen',
      line(10, () => 0.5, 1000),
    );
    expect(c.down(2, 'mouse', { x: 300, y: 300, pressure: 0.5, t: 1100 }, 'pen', 0, 9)).toBe('started');
  });

  it('sorts the hands for a tool that draws no line, by the same rules', () => {
    const c = new StrokeCapture();
    // with no pen about, every touch counts
    expect(c.land('touch', 0, 120)).toBeNull();
    expect(c.land('pen', 1000)).toBeNull();
    expect(c.latched(200_000)).toBe(true);
    expect(c.land('touch', 1010)).toBe('ignored-latch');
    c.up(1, 'pen', { x: 0, y: 0, pressure: 0, t: 1100 });
    expect(c.latched(1100 + LATCH_MS - 1)).toBe(true);
    expect(c.latched(1100 + LATCH_MS + 1)).toBe(false);
    c.releaseLatch();
    expect(c.land('touch', 1200, 120)).toBe('ignored-palm');
    expect(c.land('touch', 1200, 50)).toBeNull();
    expect(c.live).toBeNull();
  });
});
