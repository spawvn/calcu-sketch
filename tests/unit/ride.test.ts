import { describe, expect, it } from 'vitest';
import { standIn } from '../../src/draw/doodles';
import { FrameCache, Living } from '../../src/draw/living';
import type { Mark } from '../../src/draw/model';
import type { Scope } from '../../src/engine/tween';
import { hooksIn } from '../../src/mechanics/share';
import { CableRide, cableAt } from '../../src/scenes/ride';

const line = (...pts: [number, number][]): Mark => ({
  k: 's',
  tool: 'pen',
  c: 0,
  w: 10,
  p: pts.flatMap(([x, y]) => [x, y, 0.5]),
});
const box = { x: 100, y: 200, w: 400, h: 200 };

describe('what a drawing hangs by', () => {
  it('is the top of it, left and right of the middle', () => {
    // a gable: the lines are tied to its slopes, not to the air above them
    const [l, r] = hooksIn(
      [line([100, 400], [100, 300], [300, 200], [500, 300], [500, 400], [100, 400])],
      box,
    );
    expect(l?.x).toBeLessThan(0.5);
    expect(r?.x).toBeGreaterThan(0.5);
    for (const h of [l, r]) expect(h?.y).toBeCloseTo(0.26, 2);
  });

  it('is its middle where there is nothing on either side: a stick, or nothing at all', () => {
    expect(hooksIn([line([300, 200], [300, 400])], box)).toEqual([
      { x: 0.5, y: 0.5 },
      { x: 0.5, y: 0.5 },
    ]);
    expect(hooksIn([], box)).toHaveLength(2);
  });
});

describe('the ride up the cable', () => {
  const at = {
    run: async (_ms: number, fn: (k: number) => void) => fn(1),
    wait: async () => {},
  } as unknown as Scope;

  it('goes up all the way', () => {
    for (let u = 0; u < 1; u += 0.05) expect(cableAt(u + 0.05).y).toBeLessThan(cableAt(u).y);
  });

  it('takes the cheese over the top and everybody who is there to the end, with or without a hero', async () => {
    for (const ids of [['hero', 'helper'], ['helper']] as const) {
      const frames = new FrameCache();
      const riders = ids.map((id) => new Living(standIn(id, id), frames));
      const ride = new CableRide(standIn('c3.cabin', 'prop'), riders, frames);
      const left: string[] = [];
      await ride.go(at, { board: () => left.push('in'), leave: () => left.push('off') });
      expect(left).toEqual([...ids.map(() => 'in'), 'off']);
      expect(ride.aboard).toBe(true);
      expect(ride.own).toMatchObject({ alpha: 1 });
      expect(ride.own.u).toBeGreaterThan(0.8);
      for (const c of ride.cheese) expect(c).toMatchObject({ u: 1, alpha: 0 });
    }
  });
});
