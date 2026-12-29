/** Stip, the last drop of colour, and what he says. Drawn as inline SVG for the panel beside the page. */
import { useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import { createRng } from '../core/rng';
import { C, type Pt, rrectPts, Sketcher, smoothPath } from '../engine/sketch';
import { keepSums } from '../i18n';

export function Stip({ size = 84, mood = 'happy' }: { size?: number; mood?: 'happy' | 'oops' | 'wow' }) {
  const d = useMemo(() => {
    const sk = new Sketcher(createRng(404));
    const b = sk.blob(0, 0, 30, 30, 18, [
      [2, 0.03],
      [3, 0.03],
    ]);
    return { fill: smoothPath(b, true), line: sk.curve(b, { amp: 0.8, passes: 2 }) };
  }, []);
  const ink = { fill: 'none', stroke: C.ink, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const;
  return (
    <svg
      class={`stip ${mood}`}
      viewBox="-46 -44 108 94"
      width={size * (108 / 94)}
      height={size}
      aria-hidden="true"
    >
      <path d="M-10 26l-3 15M10 26l3 15" {...ink} stroke-width="3" />
      <ellipse cx="-17" cy="43" rx="9" ry="5" fill={C.ink} />
      <ellipse cx="17" cy="43" rx="9" ry="5" fill={C.ink} />
      {/* everything above the legs breathes, hops and droops together: the feet stay on the ground */}
      <g class="stip-body">
        <path d="M26 -8q20 -12 30 -32" {...ink} stroke-width="3" />
        <path d="M-27 2q-15 7 -9 21" {...ink} stroke-width="3" />
        <path d={d.fill} fill={C.coral} />
        <path
          d="M-19 -11q5 -11 17 -14"
          fill="none"
          stroke="#ffb79e"
          stroke-width="5"
          stroke-linecap="round"
          opacity="0.9"
        />
        <path d={d.line} {...ink} stroke-width="2.6" />
        {[
          [-9, -7],
          [11, -8],
        ].map(([ex, ey]) => (
          <g key={ex} class="stip-eye">
            <ellipse
              cx={ex}
              cy={ey}
              rx="8.5"
              ry={mood === 'wow' ? 11.5 : 10}
              fill="#fff"
              stroke={C.ink}
              stroke-width="1.6"
            />
            <circle
              cx={(ex as number) + 2.6}
              cy={(ey as number) + (mood === 'oops' ? 2.6 : -2.6)}
              r="3.7"
              fill={C.ink}
            />
          </g>
        ))}
        {mood === 'oops' ? (
          <path d="M-4 15q8 -7 15 0" {...ink} stroke-width="2.6" />
        ) : mood === 'wow' ? (
          <ellipse cx="3" cy="14" rx="4.500" ry="5.500" fill={C.ink} />
        ) : (
          <path d="M-5 11q8 9 16 -1" {...ink} stroke-width="2.6" />
        )}
      </g>
    </svg>
  );
}

/** A speech bubble. Its tail is on the left, pointing at Stip, or on top, pointing up at a boss on the page. */
export function Bubble({
  w,
  h,
  text,
  seed = 77,
  testid,
  tail = 'left',
}: {
  w: number;
  h: number;
  text: string;
  seed?: number;
  testid?: string;
  tail?: 'left' | 'up';
}) {
  const p = useMemo(() => {
    const sk = new Sketcher(createRng(seed));
    const r = Math.min(22, h / 2 - 2);
    const x = 14;
    if (tail === 'up') {
      const pts = rrectPts(3, 18, w - 6, h - 20, r, 40);
      // the points along the top edge that the tail takes the place of
      const from = pts.findIndex((q) => Math.abs(q[1] - 18) < 1 && Math.abs(q[0] - w / 2) < 24);
      let n = 0;
      while (
        from + n < pts.length &&
        Math.abs((pts[from + n] as Pt)[0] - w / 2) < 24 &&
        (pts[from + n] as Pt)[1] < 19
      )
        n++;
      pts.splice(from, n, [w / 2 - 16, 18], [w / 2, 0], [w / 2 + 16, 18]);
      return { fill: smoothPath(pts, true), line: sk.curve(pts, { amp: 0.8, passes: 2 }) };
    }
    const pts = rrectPts(x, 2, w - x - 3, h - 4, r, 40);
    // put the tail into the left edge, at the place nearest to two thirds of the way down
    let at = 0;
    let best = Number.POSITIVE_INFINITY;
    pts.forEach((q, i) => {
      const dd = Math.abs(q[0] - x) + Math.abs(q[1] - h * 0.66);
      if (dd < best) {
        best = dd;
        at = i;
      }
    });
    pts.splice(at, 1, [x, h * 0.72], [0, h * 0.62], [x, h * 0.46]);
    return { fill: smoothPath(pts, true), line: sk.curve(pts, { amp: 0.8, passes: 2 }) };
  }, [Math.round(w), Math.round(h), seed, tail]);
  // a long line is written smaller, so that it never runs out of the bubble
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    // As tall as its words and its margins, for as long as it is measured. In the middle of a box of a fixed
    // height, words grow into the margins on both sides before the box says that they do not fit.
    el.style.display = 'block';
    el.style.bottom = 'auto';
    let size = 23;
    el.style.fontSize = `${size}px`;
    while (size > 14 && el.offsetHeight > h) {
      size -= 1;
      el.style.fontSize = `${size}px`;
    }
    el.style.display = '';
    el.style.bottom = '';
  }, [text, Math.round(w), Math.round(h)]);
  return (
    <div class={`bubble sk shadow ${tail}`} style={{ width: `${w}px`, height: `${h}px` }}>
      <svg viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
        <path d={p.fill} fill={C.white} />
        <path
          d={p.line}
          fill="none"
          stroke={C.ink}
          stroke-width="2.6"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      {/* a new line is a new element, so it comes in with a little rise */}
      <div key={text} class="sk-in bubble-text" data-testid={testid} ref={box}>
        {keepSums(text)}
      </div>
    </div>
  );
}
