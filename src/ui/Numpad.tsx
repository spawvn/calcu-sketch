/** The big numpad. Every answer in the game is typed here: three columns, four rows, nothing else. */
import { useEffect } from 'preact/hooks';
import type { Layout } from '../core/layout';
import { C } from '../engine/sketch';
import { taps } from '../platform/taps';
import { SketchBox } from './Sketchy';

export interface NumpadProps {
  layout: Layout;
  onDigit: (d: number) => void;
  onDelete: () => void;
  onOk: () => void;
  disabled?: boolean;
  /** OK is greyed out until something is typed. */
  canOk?: boolean;
  /** The keys breathe, to say "type here". */
  pulse?: boolean;
  labels: { del: string; ok: string };
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'] as const;
// tiny fixed tilts, so the keys look placed by hand but never jump about
const TILT = [-1.1, 0.6, -0.4, 0.9, -0.7, 1.2, -0.9, 0.3, 1.0, -0.5, 0.8, -1.2];

export function Numpad({
  layout,
  onDigit,
  onDelete,
  onOk,
  disabled = false,
  canOk = true,
  pulse = false,
  labels,
}: NumpadProps) {
  const { numpad, keyW, keyH, keyGap } = layout;

  useEffect(() => {
    // A keyboard works too. Handy at a desk; on the iPad nobody will notice.
    const onKey = (e: KeyboardEvent) => {
      if (disabled || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key >= '0' && e.key <= '9') onDigit(Number(e.key));
      else if (e.key === 'Backspace') onDelete();
      else if (e.key === 'Enter' && canOk) onOk();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [disabled, canOk, onDigit, onDelete, onOk]);

  const press = (k: (typeof KEYS)[number]) => (e: PointerEvent) => {
    e.preventDefault();
    if (disabled) return;
    // the hand that holds the pencil over the scratch paper may rest on the keys
    if (taps.isPalm(e.pointerType, e.width, e.height, e.timeStamp)) return;
    if (k === 'del') onDelete();
    else if (k === 'ok') {
      if (canOk) onOk();
    } else onDigit(Number(k));
  };

  return (
    <div
      class={pulse ? 'abs pulse' : 'abs'}
      style={{ left: `${numpad.x}px`, top: `${numpad.y}px`, width: `${numpad.w}px`, height: `${numpad.h}px` }}
      data-testid="numpad"
    >
      {KEYS.map((k, i) => {
        const x = (i % 3) * (keyW + keyGap);
        const y = Math.floor(i / 3) * (keyH + keyGap);
        const off = disabled || (k === 'ok' && !canOk);
        const fill = k === 'del' ? '#ffe0d4' : k === 'ok' ? (off ? '#dcebd3' : '#8fdc78') : C.white;
        return (
          <button
            key={k}
            type="button"
            class="key hit abs"
            style={{ left: `${x}px`, top: `${y}px` }}
            data-key={k}
            aria-label={k === 'del' ? labels.del : k === 'ok' ? labels.ok : k}
            disabled={off}
            onPointerDown={press(k)}
          >
            <SketchBox
              w={keyW}
              h={keyH}
              r={17}
              seed={55 + i}
              fill={fill}
              tilt={TILT[i]}
              class={off ? 'off' : ''}
            >
              {k === 'ok' ? (
                <svg width={keyW * 0.5} height={keyH * 0.5} viewBox="0 0 50 40" aria-hidden="true">
                  <path
                    d="M8 21 L20 33 L43 8"
                    fill="none"
                    stroke={C.ink}
                    stroke-width="7"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              ) : k === 'del' ? (
                <svg width={keyW * 0.52} height={keyH * 0.46} viewBox="0 0 56 40" aria-hidden="true">
                  <path
                    d="M3 20 L17 5 H52 V35 H17 Z"
                    fill="none"
                    stroke={C.ink}
                    stroke-width="3.4"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                  <path
                    d="M27 13 L41 27 M41 13 L27 27"
                    fill="none"
                    stroke={C.ink}
                    stroke-width="3.4"
                    stroke-linecap="round"
                  />
                </svg>
              ) : (
                <span class="num">{k}</span>
              )}
            </SketchBox>
          </button>
        );
      })}
    </div>
  );
}
