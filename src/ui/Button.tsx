/**
 * A hand-drawn button that answers on touch-down, with an optional press-and-hold for anything destructive.
 * Inside a list that scrolls it answers on the lift instead (`onLift`).
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { C } from '../engine/sketch';
import { taps } from '../platform/taps';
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
  /**
   * Answers when the finger lifts, not when it lands. For a button inside something that scrolls: a finger
   * that lands on it to push the list along must not press it.
   */
  onLift?: boolean;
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
  onLift = false,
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
    // a button that waits for the lift leaves the touch to the list it sits in
    if (onLift && !hold) return;
    e.preventDefault();
    if (disabled) return;
    // the side of a hand resting beside the pencil is not a finger
    if (taps.isPalm(e.pointerType, e.width, e.height, e.timeStamp)) return;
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
      onClick={onLift && !hold ? () => !disabled && onPress() : undefined}
      onKeyDown={(e) => {
        // a button that answers on the lift gets its key press as a click
        if ((e.key === 'Enter' || e.key === ' ') && !disabled && !hold && !onLift) onPress();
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
