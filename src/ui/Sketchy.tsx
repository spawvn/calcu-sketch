/** Hand-drawn boxes for the menus: the same wobbly lines as the world, as inline SVG. */
import type { ComponentChildren, CSSProperties } from 'preact';
import { useMemo } from 'preact/hooks';
import { createRng } from '../core/rng';
import { C, rrectPts, Sketcher, smoothPath } from '../engine/sketch';

export interface SketchBoxProps {
  w: number;
  h: number;
  r?: number;
  seed?: number;
  fill?: string;
  stroke?: string;
  sw?: number;
  shadow?: boolean;
  /** Degrees. A little tilt keeps things from looking machine-made. */
  tilt?: number;
  class?: string;
  style?: CSSProperties;
  children?: ComponentChildren;
}

export function sketchBoxPaths(
  w: number,
  h: number,
  r: number,
  seed: number,
): { fill: string; line: string } {
  const sk = new Sketcher(createRng(seed));
  const pts = rrectPts(1.5, 1.5, w - 3, h - 3, r, 40);
  return { fill: smoothPath(pts, true), line: sk.curve(pts, { amp: Math.min(1.1, w / 60), passes: 2 }) };
}

export function SketchBox({
  w,
  h,
  r = 16,
  seed = 1,
  fill = C.white,
  stroke = C.ink,
  sw = 2.6,
  shadow = true,
  tilt = 0,
  class: cls = '',
  style,
  children,
}: SketchBoxProps) {
  const p = useMemo(() => sketchBoxPaths(w, h, r, seed), [Math.round(w), Math.round(h), r, seed]);
  return (
    <div
      class={`sk ${shadow ? 'shadow' : ''} ${cls}`}
      style={{
        width: `${w}px`,
        height: `${h}px`,
        transform: tilt ? `rotate(${tilt}deg)` : undefined,
        ...style,
      }}
    >
      <svg viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
        <path d={p.fill} fill={fill} />
        <path
          d={p.line}
          fill="none"
          stroke={stroke}
          stroke-width={sw}
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      <div class="sk-in">{children}</div>
    </div>
  );
}
