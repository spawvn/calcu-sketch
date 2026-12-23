import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Blot } from '../../src/scenes/art/blot';
import { Eraser, RUBBER } from '../../src/scenes/art/eraser';

// a blot keeps its outline as a browser path; these tests run without a browser
beforeAll(() => vi.stubGlobal('Path2D', class {}));
afterAll(() => vi.unstubAllGlobals());

/** A canvas that draws nothing and writes down what it was asked to do. */
function paper(): { ctx: CanvasRenderingContext2D; asked: (what: string) => unknown[][] } {
  const calls: [string, unknown[]][] = [];
  const held: Record<string, unknown> = { globalAlpha: 1 };
  const ctx: unknown = new Proxy(held, {
    get(target, key: string) {
      if (key in target) return target[key];
      return (...args: unknown[]) => {
        calls.push([key, args]);
        return ctx;
      };
    },
    set(target, key: string, value) {
      target[key] = value;
      return true;
    },
  });
  return {
    ctx: ctx as CanvasRenderingContext2D,
    asked: (what) => calls.filter(([name]) => name === what).map(([, args]) => args),
  };
}

function eraser(): Eraser {
  const e = new Eraser(936);
  e.x = 500;
  e.y = 170;
  e.rx = 220;
  e.ry = 88;
  e.belly = '936';
  e.mood = 'grumpy';
  return e;
}

describe('the Evil Eraser', () => {
  it('stands in a blot’s place: the same handles, in rubber', () => {
    const e = eraser();
    expect(e).toBeInstanceOf(Blot);
    expect(e.color).toBe(RUBBER);
    expect(e.tamed).toBe(false);
  });

  it('has a purple mist round him, and the number on his sleeve', () => {
    const { ctx, asked } = paper();
    const e = eraser();
    e.update(16);
    e.draw(ctx);
    // eleven puffs round him and four wisps rising off him
    expect(asked('createRadialGradient')).toHaveLength(15);
    expect(asked('fillText').map((args) => args[0])).toContain('936');
  });

  it('every puff of mist stays near him', () => {
    const { ctx, asked } = paper();
    const e = eraser();
    for (let t = 0; t < 40; t++) {
      e.update(250);
      e.draw(ctx);
    }
    for (const [x, y, , , , r] of asked('createRadialGradient') as number[][]) {
      // measured from the middle of his body, in his own units
      expect(Math.abs(x as number)).toBeLessThan(e.rx * 1.2);
      expect(Math.abs(y as number)).toBeLessThan(e.ry * 2.2);
      expect(r as number).toBeGreaterThan(0);
      expect(r as number).toBeLessThan(e.ry);
    }
  });

  it('cut down to size he is tame: no mist, and nothing on his sleeve', () => {
    const { ctx, asked } = paper();
    const e = eraser();
    e.tamed = true;
    e.belly = '';
    e.mood = 'giggle';
    e.update(16);
    e.draw(ctx);
    expect(asked('createRadialGradient')).toHaveLength(0);
    expect(asked('fillText')).toHaveLength(0);
    // still drawn: the block and its sleeve
    expect(asked('fill').length).toBeGreaterThan(2);
  });

  it('has fewer parts once he is tame: the tail goes, the horns stay as stubs', () => {
    const count = (tamed: boolean): number => {
      const { ctx, asked } = paper();
      const e = eraser();
      e.tamed = tamed;
      e.crumbs = false;
      e.mood = 'awake';
      e.draw(ctx);
      return asked('closePath').length;
    };
    // three closed outlines fewer: the point of the tail and the two fangs
    expect(count(false) - count(true)).toBe(3);
  });

  it('is not drawn at all while he is away', () => {
    const { ctx, asked } = paper();
    const e = eraser();
    e.alpha = 0;
    e.draw(ctx);
    expect(asked('save')).toHaveLength(0);
  });
});
