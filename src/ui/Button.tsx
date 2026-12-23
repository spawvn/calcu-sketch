/** A hand-drawn button that answers on touch-down, with an optional press-and-hold for anything destructive. */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { C } from '../engine/sketch';
import { SketchBox } from './Sketchy';

export interface SkButtonProps {
  w: number;
  h: number;
  seed?: number;
  label: string;
  testid?: string;
  fill?: string;
  /** Shown pressed in and ringed: the tool in use, the colour in use. */
  active?: boolean;
  disabled?: boolean;
  /** Milliseconds the button has to be held before it fires. A ring fills while holding. */
  hold?: number;
  r?: number;
  onPress: () => void;
  children?: ComponentChildren;
}

export function SkButton({
  w,
  h,
  seed = 1,
  label,
  testid,
  fill = C.white,
  active = false,
  disabled = false,
  hold = 0,
  r = 14,
  onPress,
  children,
}: SkButtonProps) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const stop = () => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    setHolding(false);
  };
  useEffect(() => stop, []);
  const down = (e: PointerEvent) => {
    e.preventDefault();
    if (disabled) return;
    if (!hold) {
      onPress();
      return;
    }
    setHolding(true);
    timer.current = window.setTimeout(() => {
      stop();
      onPress();
    }, hold);
  };
  return (
    <button
      type="button"
      class={`hit key skb ${active ? 'on' : ''} ${holding ? 'holding' : ''}`}
      style={{ width: `${w}px`, height: `${h}px`, '--hold': `${hold}ms` }}
      aria-label={label}
      aria-pressed={active}
      data-testid={testid}
      disabled={disabled}
      onPointerDown={down}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !disabled && !hold) onPress();
      }}
    >
      <SketchBox
        w={w}
        h={h}
        r={r}
        seed={seed}
        fill={disabled ? '#cfd3cf' : fill}
        stroke={disabled ? '#7d8a8c' : C.ink}
        sw={active ? 4.2 : 2.6}
        shadow={!disabled}
        class={disabled ? 'off' : ''}
      >
        {children}
      </SketchBox>
      {hold > 0 && <span class="hold-fill" />}
    </button>
  );
}
