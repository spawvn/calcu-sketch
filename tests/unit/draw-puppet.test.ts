import { describe, expect, it } from 'vitest';
import {
  addMark,
  clear,
  type Limb,
  type Mark,
  newDrawing,
  type StrokeMark,
  sanitizeDrawing,
  undo,
  visibleMarks,
} from '../../src/draw/model';
import {
  type Bearing,
  gaitFor,
  isPuppet,
  limbAngle,
  limbsOf,
  MANNEQUIN,
  partMarks,
  partOf,
  rigOf,
} from '../../src/draw/puppet';

/** A line through the given points. */
const line = (pts: [number, number][], limb?: Limb, tool: StrokeMark['tool'] = 'pen'): StrokeMark => {
  const m: StrokeMark = { k: 's', tool, c: 0, w: 9, p: pts.flatMap(([x, y]) => [x, y, 0.5]) };
  if (limb) m.limb = limb;
  return m;
};

const M = MANNEQUIN;
/** A figure drawn over the mannequin: a body, two eyes, and each limb from its joint to its end. */
const figure = (): Mark[] => [
  line([
    [M.body.x - M.body.rx, M.body.y],
    [M.body.x, M.body.y - M.body.ry],
    [M.body.x + M.body.rx, M.body.y],
    [M.body.x, M.body.y + M.body.ry],
  ]),
  { k: 'e', x: 470, y: 280, r: 24 },
  { k: 'e', x: 530, y: 280, r: 24 },
  line(
    [
      [M.joints.armL.x, M.joints.armL.y],
      [M.ends.armL.x, M.ends.armL.y],
    ],
    'armL',
  ),
  line(
    [
      [M.ends.armR.x, M.ends.armR.y],
      [M.joints.armR.x, M.joints.armR.y],
    ],
    'armR',
  ),
  line(
    [
      [M.joints.legL.x, M.joints.legL.y],
      [M.ends.legL.x, M.ends.legL.y],
    ],
    'legL',
  ),
  line(
    [
      [M.joints.legR.x, M.joints.legR.y],
      [M.ends.legR.x, M.ends.legR.y],
    ],
    'legR',
  ),
];

const standing: Bearing = { gait: 0, stride: 0, raise: 0, t: 0 };

/** Where a limb's far end is once the limb has turned by an angle about its joint. */
const turned = (joint: { x: number; y: number }, tip: { x: number; y: number }, a: number) => ({
  x: joint.x + (tip.x - joint.x) * Math.cos(a) - (tip.y - joint.y) * Math.sin(a),
  y: joint.y + (tip.x - joint.x) * Math.sin(a) + (tip.y - joint.y) * Math.cos(a),
});

describe('puppets', () => {
  it('a drawing is a puppet once a limb has a line of its own, and stops being one when that line goes', () => {
    const d = newDrawing('hero', 'hero', 1);
    addMark(
      d,
      line([
        [400, 400],
        [600, 600],
      ]),
      2,
    );
    expect(isPuppet(visibleMarks(d))).toBe(false);
    addMark(
      d,
      line(
        [
          [392, 468],
          [296, 652],
        ],
        'armL',
      ),
      3,
    );
    expect(isPuppet(visibleMarks(d))).toBe(true);
    expect(limbsOf(visibleMarks(d))).toEqual(['armL']);
    undo(d, 4);
    expect(isPuppet(visibleMarks(d))).toBe(false);
    addMark(
      d,
      line(
        [
          [446, 686],
          [426, 900],
        ],
        'legL',
      ),
      5,
    );
    clear(d, 6);
    expect(isPuppet(visibleMarks(d))).toBe(false);
    // a limb that only the eraser was used on is not a limb
    addMark(
      d,
      line(
        [
          [446, 686],
          [426, 900],
        ],
        'legR',
        'eraser',
      ),
      7,
    );
    expect(isPuppet(visibleMarks(d))).toBe(false);
  });

  it('sorts lines into parts: legs first, and the eraser rubs in every part', () => {
    const marks = [
      ...figure(),
      line(
        [
          [300, 300],
          [700, 700],
        ],
        undefined,
        'eraser',
      ),
    ];
    expect(marks.map(partOf)).toEqual(['body', 'body', 'body', 'armL', 'armR', 'legL', 'legR', 'body']);
    expect(limbsOf(marks)).toEqual(['legL', 'legR', 'armL', 'armR']);
    expect(partMarks(marks, 'body').map((m) => m.tool)).toEqual(['pen', 'eraser']);
    expect(partMarks(marks, 'armL').map((m) => m.tool)).toEqual(['pen', 'eraser']);
    expect(partMarks(marks, 'armL')[0]?.limb).toBe('armL');
    const rig = rigOf(marks);
    expect(rig.limbs.map((l) => l.limb)).toEqual(['legL', 'legR', 'armL', 'armR']);
    expect(rig.body).toHaveLength(2);
  });

  it('hangs every limb from the end nearest the body, whichever way the line was drawn', () => {
    const rig = rigOf(figure());
    for (const l of rig.limbs) {
      expect(l.joint).toEqual(M.joints[l.limb]);
      expect(l.side).toBe(l.limb.endsWith('L') ? -1 : 1);
    }
  });

  it('standing still, every limb hangs as it was drawn', () => {
    for (const l of rigOf(figure()).limbs) expect(limbAngle(l, standing)).toBeCloseTo(0, 6);
  });

  it('walking, the legs swing against each other and each arm goes with the other leg', () => {
    const rig = rigOf(figure());
    const of = (limb: Limb, b: Bearing) =>
      limbAngle(rig.limbs.find((l) => l.limb === limb) as (typeof rig.limbs)[number], b);
    const step: Bearing = { gait: Math.PI / 2, stride: 1, raise: 0, t: 0 };
    expect(of('legL', step)).toBeGreaterThan(0.3);
    expect(of('legR', step)).toBeCloseTo(-of('legL', step), 6);
    expect(Math.sign(of('armL', step))).toBe(Math.sign(of('legR', step)));
    expect(Math.sign(of('armR', step))).toBe(Math.sign(of('legL', step)));
    // half a stride on, they have changed places
    const next: Bearing = { ...step, gait: Math.PI * 1.5 };
    expect(of('legL', next)).toBeCloseTo(-of('legL', step), 6);
    // a leg never swings further than a step
    for (let g = 0; g < 7; g += 0.1) expect(Math.abs(of('legL', { ...step, gait: g }))).toBeLessThan(0.6);
    expect(gaitFor(100, 140)).toBeGreaterThan(gaitFor(100, 280));
  });

  it('arms go up on their own side, round the outside of the body', () => {
    const rig = rigOf(figure());
    const up: Bearing = { gait: 0, stride: 0, raise: 1, t: 0 };
    for (const l of rig.limbs.filter((l) => l.limb.startsWith('arm'))) {
      const hand = turned(l.joint, M.ends[l.limb], limbAngle(l, up));
      // the hand is above the shoulder, and further out than the shoulder
      expect(hand.y).toBeLessThan(l.joint.y - 100);
      expect((hand.x - l.joint.x) * l.side).toBeGreaterThan(20);
      // and halfway up it is out to the side, not across the body
      const half = turned(l.joint, M.ends[l.limb], limbAngle(l, { ...up, raise: 0.5 }));
      expect((half.x - M.body.x) * l.side).toBeGreaterThan(M.body.rx);
    }
    // legs stay where they are
    for (const l of rig.limbs.filter((l) => l.limb.startsWith('leg')))
      expect(limbAngle(l, up)).toBeCloseTo(0, 6);
  });

  it('works for a figure drawn anywhere, with the buttons mixed up, and for arms that are up already', () => {
    // a small figure in a corner; its right arm was drawn with the "left arm" button
    const body = line([
      [100, 100],
      [160, 100],
      [160, 200],
      [100, 200],
      [100, 100],
    ]);
    const arm = line(
      [
        [160, 120],
        [200, 170],
      ],
      'armL',
    );
    const rig = rigOf([body, arm]);
    const l = rig.limbs[0] as (typeof rig.limbs)[number];
    expect(l.joint).toEqual({ x: 160, y: 120 });
    expect(l.side).toBe(1);
    const hand = turned(l.joint, { x: 200, y: 170 }, limbAngle(l, { ...standing, raise: 1 }));
    expect(hand.y).toBeLessThan(120);
    expect(hand.x).toBeGreaterThan(160);
    // an arm drawn in the air hardly moves when it is raised
    const raised = rigOf([
      body,
      line(
        [
          [160, 120],
          [185, 60],
        ],
        'armR',
      ),
    ]).limbs[0] as (typeof rig.limbs)[number];
    expect(Math.abs(raised.up)).toBeLessThan(0.5);
    // limbs without a body hang from the mannequin's joints
    const lone = rigOf([
      line(
        [
          [M.ends.legL.x, M.ends.legL.y],
          [M.joints.legL.x, M.joints.legL.y],
        ],
        'legL',
      ),
    ]);
    expect(lone.limbs[0]?.joint).toEqual(M.joints.legL);
  });

  it('a limb survives a backup, and a made-up one is dropped without losing the line', () => {
    const d = newDrawing('hero', 'hero', 1);
    for (const m of figure()) addMark(d, m, 2);
    const copy = JSON.parse(JSON.stringify(d)) as { marks: Record<string, unknown>[] };
    (copy.marks[3] as Record<string, unknown>).limb = 'tail';
    const back = sanitizeDrawing(copy);
    expect(back?.marks.map(partOf)).toEqual(['body', 'body', 'body', 'body', 'armR', 'legL', 'legR']);
    expect(back?.marks).toHaveLength(7);
    expect(isPuppet(back?.marks ?? [])).toBe(true);
  });
});
