/** Small hand-drawn icons for buttons. All drawn on a 48 × 48 grid with round ink lines. */
import type { ComponentChildren } from 'preact';

export type IconName =
  | 'pen'
  | 'marker'
  | 'eraser'
  | 'eye'
  | 'undo'
  | 'redo'
  | 'clear'
  | 'surprise'
  | 'done'
  | 'back'
  | 'plus'
  | 'share'
  | 'pencilOnly'
  | 'hop'
  | 'waddle'
  | 'float'
  | 'wiggle'
  | 'roll'
  | 'life'
  | 'gear'
  | 'note'
  | 'noteOff'
  | 'monster'
  | 'tower'
  | 'sheet';

const INK = '#221d2b';

const paths: Record<IconName, ComponentChildren> = {
  pen: (
    <>
      <path d="M33 7l8 8-22 22-10 3 2-11z" fill="#fffdf6" />
      <path d="M29 11l8 8M9 40l3-11" />
      <path d="M9 40l4-1-3-3z" fill={INK} />
    </>
  ),
  marker: (
    <>
      <path d="M30 6l12 12-17 17-12-12z" fill="#ffc93c" />
      <path d="M13 23l12 12-6 5H9l-2-2z" fill="#fffdf6" />
      <path d="M5 43h14" stroke-width="5" stroke="#ff9f1c" />
    </>
  ),
  eraser: (
    <>
      <path d="M27 7l14 14-16 18H13l-7-7z" fill="#ff7fb0" />
      <path d="M17 17l14 14" />
      <path d="M13 39l-7-7 11-12 14 14-6 5z" fill="#fffdf6" />
      <path d="M22 41h20" />
    </>
  ),
  eye: (
    <>
      <circle cx="24" cy="24" r="16" fill="#fffdf6" />
      <circle cx="28" cy="27" r="7" fill={INK} />
      <circle cx="26" cy="25" r="2" fill="#fffdf6" stroke="none" />
    </>
  ),
  undo: <path d="M18 10l-9 9 9 9M10 19h18a11 11 0 010 22H17" />,
  redo: <path d="M30 10l9 9-9 9M38 19H20a11 11 0 000 22h11" />,
  clear: (
    <>
      <path d="M11 14h26l-3 27H14z" fill="#fffdf6" />
      <path d="M7 14h34M19 14V8h10v6M20 22v12M28 22v12" />
    </>
  ),
  surprise: (
    <>
      <path d="M24 5l4 13 13 4-13 4-4 13-4-13-13-4 13-4z" fill="#ffc93c" />
      <path
        d="M39 31l1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500z"
        fill="#fffdf6"
        stroke-width="2.4"
      />
    </>
  ),
  done: <path d="M8 26l11 11L41 12" stroke-width="6" />,
  back: <path d="M22 10L8 24l14 14M9 24h31" stroke-width="4.5" />,
  plus: <path d="M24 8v32M8 24h32" stroke-width="5.5" />,
  share: <path d="M24 30V6M15 14l9-9 9 9M10 24v17h28V24" />,
  pencilOnly: (
    <>
      <path d="M30 6l9 9-20 20-11 3 3-11z" fill="#ffc93c" />
      <path d="M26 10l9 9" />
      <path d="M6 44h36" stroke-width="2.6" stroke-dasharray="1 6" />
    </>
  ),
  hop: (
    <>
      <path d="M5 40q10-36 20 0q7-22 16 0" fill="none" stroke-dasharray="1 7" />
      <circle cx="15" cy="15" r="6" fill="#ff6a3d" />
    </>
  ),
  waddle: (
    <>
      <path d="M6 38l10-8 8 8 8-8 10 8" fill="none" />
      <circle cx="24" cy="17" r="7" fill="#ff6a3d" transform="rotate(-14 24 24)" />
    </>
  ),
  float: (
    <>
      <path d="M5 36q6-7 12 0t12 0 12 0" fill="none" />
      <circle cx="24" cy="16" r="7" fill="#ff6a3d" />
      <path d="M17 6q7-5 14 0" fill="none" stroke-width="2.4" />
    </>
  ),
  wiggle: (
    <>
      <path d="M6 30q5-14 10 0t10 0 10 0 6-6" fill="none" stroke="#ff6a3d" stroke-width="7" />
      <path d="M6 30q5-14 10 0t10 0 10 0 6-6" fill="none" stroke-width="2.4" stroke-dasharray="1 6" />
    </>
  ),
  roll: (
    <>
      <circle cx="22" cy="24" r="12" fill="#ff6a3d" />
      <path d="M22 12a12 12 0 0112 12M38 10q7 8 3 20M40 30l1-7M40 30l-7-2" fill="none" />
      <path d="M5 40h38" stroke-width="2.6" />
    </>
  ),
  monster: (
    <>
      <path
        d="M8 31c0-13 6-22 16-22s16 9 16 22c0 5-3 7-5 5s-4-2-5 1-5 3-6 0-4-3-5-1-5 2-6 0-5-1-5-5z"
        fill="#8f5be8"
      />
      <circle cx="18" cy="23" r="4" fill="#fffdf6" />
      <circle cx="30" cy="23" r="4" fill="#fffdf6" />
      <path d="M9 8l5 5M39 8l-5 5" />
    </>
  ),
  sheet: (
    <>
      <path d="M11 5h20l7 7v31H11z" fill="#fffdf6" />
      <path d="M31 5v7h7" />
      <path d="M17 20h14M17 27h14" stroke="#3f8fe0" />
      <path d="M17 35l4 4 9-9" stroke="#e0393e" />
    </>
  ),
  tower: (
    <>
      <path d="M14 44V17h-3V6h6v5h4V6h6v5h4V6h6v11h-3v27z" fill="#6b5bb8" />
      <path d="M20 44V33a4 4 0 018 0v11" fill="#ffc93c" />
      <path d="M24 19v6" stroke="#fffdf6" />
    </>
  ),
  gear: (
    <>
      <path
        d="M24 5l4 5 6-2 2 6 6 2-2 6 5 4-5 4 2 6-6 2-2 6-6-2-4 5-4-5-6 2-2-6-6-2 2-6-5-4 5-4-2-6 6-2 2-6 6 2z"
        fill="#fffdf6"
      />
      <circle cx="24" cy="24" r="6" />
    </>
  ),
  note: (
    <>
      <path d="M17 35V13l21-5v22" />
      <path d="M17 21l21-5" />
      <ellipse cx="12" cy="36" rx="5.5" ry="4.5" fill={INK} />
      <ellipse cx="33" cy="31" rx="5.5" ry="4.5" fill={INK} />
    </>
  ),
  noteOff: (
    <>
      <g opacity="0.45">
        <path d="M17 35V13l21-5v22" />
        <path d="M17 21l21-5" />
        <ellipse cx="12" cy="36" rx="5.5" ry="4.5" fill={INK} />
        <ellipse cx="33" cy="31" rx="5.5" ry="4.5" fill={INK} />
      </g>
      <path d="M8 7l32 34" stroke="#ff6a3d" stroke-width="4.6" />
    </>
  ),
  life: (
    <>
      <path d="M24 41C8 30 6 19 11 13c5-5 11-2 13 3 2-5 8-8 13-3 5 6 3 17-13 28z" fill="#ff6a3d" />
      <path d="M31 4l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ffc93c" stroke-width="2.2" />
    </>
  ),
};

/**
 * The little mannequin of the puppet workshop. With a part named, that part is in ink and the rest is faint:
 * the button for "now draw this arm". With 'all' it is the whole figure with its joints, for the workshop's own button.
 */
export function PuppetIcon({
  part,
  size = 40,
}: {
  part: 'all' | 'body' | 'armL' | 'armR' | 'legL' | 'legR';
  size?: number;
}) {
  const FAINT = '#c9c4d2';
  const ink = (p: typeof part) => (part === 'all' || part === p ? INK : FAINT);
  const wide = (p: typeof part) => (part === p ? 4.6 : 3.2);
  const limb = (p: 'armL' | 'armR' | 'legL' | 'legR', d: string) => (
    <path d={d} stroke={ink(p)} stroke-width={wide(p)} />
  );
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      fill="none"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {limb('legL', 'M21 33l-3 11')}
      {limb('legR', 'M27 33l3 11')}
      <ellipse
        cx="24"
        cy="25"
        rx="7.5"
        ry="9.5"
        fill="#fffdf6"
        stroke={ink('body')}
        stroke-width={wide('body')}
      />
      <circle cx="24" cy="9" r="6" fill="#fffdf6" stroke={ink('body')} stroke-width={wide('body')} />
      {limb('armL', 'M17 20l-9 9')}
      {limb('armR', 'M31 20l9 9')}
      {part === 'all' &&
        [
          [17, 20],
          [31, 20],
          [21, 33],
          [27, 33],
        ].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.6" fill="#ff6a3d" stroke="none" />)}
    </svg>
  );
}

export function Icon({ name, size = 40 }: { name: IconName; size?: number }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      fill="none"
      stroke={INK}
      stroke-width="3.4"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
