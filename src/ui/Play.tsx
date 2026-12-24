/** What sits around a page being played: the row of stars, Stip and his bubble, the sum, and the numpad. */
import { signal } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { layout } from '../app/state';
import { caption } from '../app/talk';
import { PAGE_W, type Rect } from '../core/layout';
import { createRng } from '../core/rng';
import type { StepView } from '../core/session';
import { hasBox, readFrac } from '../core/skills/num';
import { type Key, t } from '../i18n';
import { CHAPTER_COLOUR } from '../scenes/art/polder';
import { type PlayScene, typedText } from '../scenes/play';
import { SkButton } from './Button';
import { Icon } from './Icons';
import { Numpad } from './Numpad';
import { SketchBox } from './Sketchy';
import { Bubble, Stip } from './Stip';

const px = (r: Rect) => ({ left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });

/** What was scribbled on the scratch paper of each sum, so closing the paper does not lose it. */
const scribbles = new Map<string, number[][]>();

/**
 * Scratch paper over the page: the player's own sums, written with a finger or the pencil. Nothing on it
 * is read by the game.
 */
function Scratch({ rect, onClose }: { rect: Rect; onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const id = scratchId.value;
  const paint = () => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const dpr = c.width / Math.max(1, rect.w);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.lineWidth = 3.5 * dpr;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#221d2b';
    for (const line of scribbles.get(id) ?? []) {
      ctx.beginPath();
      for (let i = 0; i < line.length; i += 2) {
        const x = (line[i] as number) * c.width;
        const y = (line[i + 1] as number) * c.height;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      if (line.length === 2) ctx.lineTo((line[0] as number) * c.width + 0.1, (line[1] as number) * c.height);
      ctx.stroke();
    }
  };
  // before the screen is painted: a sheet opened again shows its lines at once, not a frame later
  useLayoutEffect(paint);
  const at = (e: PointerEvent): [number, number] => {
    const r = (ref.current as HTMLCanvasElement).getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };
  /** The finger, pen or mouse that is writing: one line at a time. */
  const writing = useRef<{ id: number; pen: boolean } | null>(null);
  const down = (e: PointerEvent) => {
    const pen = e.pointerType === 'pen';
    // a hand that comes to rest on the sheet does not take the line from the pen
    if (writing.current?.pen && !pen) return;
    writing.current = { id: e.pointerId, pen };
    try {
      // the line goes on when the pointer slides off the sheet
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // a pointer that cannot be captured still writes while it is over the sheet
    }
    const lines = scribbles.get(id) ?? [];
    lines.push([...at(e)]);
    scribbles.set(id, lines);
    paint();
  };
  const move = (e: PointerEvent) => {
    if (writing.current?.id !== e.pointerId) return;
    const lines = scribbles.get(id);
    const line = lines?.[lines.length - 1];
    if (!line) return;
    line.push(...at(e));
    paint();
  };
  const up = (e: PointerEvent) => {
    if (writing.current?.id === e.pointerId) writing.current = null;
  };
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  return (
    <div class="abs scratch" style={px(rect)} data-testid="scratch-paper">
      <canvas
        ref={ref}
        width={Math.round(rect.w * dpr)}
        height={Math.round(rect.h * dpr)}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
      <div class="scratch-tools">
        <SkButton
          w={110}
          h={46}
          seed={33}
          r={12}
          label={t('play.scratch.wipe')}
          testid="scratch-wipe"
          onPress={() => {
            scribbles.set(id, []);
            paint();
          }}
        >
          <span class="next-label small">{t('play.scratch.wipe')}</span>
        </SkButton>
        <SkButton
          w={110}
          h={46}
          seed={34}
          r={12}
          label={t('play.scratch.close')}
          testid="scratch-close"
          onPress={onClose}
        >
          <span class="next-label small">{t('play.scratch.close')}</span>
        </SkButton>
      </div>
    </div>
  );
}

/** The sum whose scratch paper is open. */
const scratchId = signal('');

/** A star drawn by hand: its five points are not quite alike. */
function starShape(n: number): string {
  const rng = createRng(`star:${n}`);
  const points: string[] = [];
  for (let i = 0; i < 10; i++) {
    const way = -Math.PI / 2 + (i * Math.PI) / 5 + rng.range(-0.06, 0.06);
    const far = (i % 2 === 0 ? 10.2 : 4.9) * rng.range(0.94, 1.03);
    points.push(`${(12 + Math.cos(way) * far).toFixed(2)} ${(12.6 + Math.sin(way) * far).toFixed(2)}`);
  }
  return `M${points.join('L')}Z`;
}

/** A few stars and a few ways to lean, so that a row of them does not look printed. */
const STAR_SHAPES = [0, 1, 2, 3].map(starShape);
const STAR_TILT = [-7, 5, -3, 8, -5];

/**
 * One star of the row at the top of a page, one for every sum the page plans. It is paper white until its sum is
 * done, then painted in the page's colour: all of it for a first try, half of it for a sum that took some help.
 */
function Star({ n, size, filled, colour }: { n: number; size: number; filled: number; colour?: string }) {
  const d = STAR_SHAPES[n % STAR_SHAPES.length] as string;
  const paint = <path class="star-paint" d={d} />;
  return (
    <svg
      class={`star ${filled >= 1 ? 'full' : filled > 0 ? 'half' : ''}`}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      style={{
        '--dab': colour,
        '--tilt': `${STAR_TILT[n % STAR_TILT.length]}deg`,
        // a small star gets a thinner line, or the line is all there is of it
        '--line': `${Math.max(1.5, Math.min(2.5, size / 12)).toFixed(2)}px`,
      }}
      aria-hidden="true"
    >
      <path class="star-paper" d={d} />
      {filled >= 1 ? (
        paint
      ) : filled > 0 ? (
        // the left half only: an inner picture half as wide cuts the paint off down the middle
        <svg width="12" height="24" viewBox="0 0 12 24" style={{ overflow: 'hidden' }} aria-hidden="true">
          {paint}
        </svg>
      ) : null}
      <path class="star-line" d={d} />
    </svg>
  );
}

/** A fraction the way it is written on paper: top over bottom with a line between, the whole in front. */
function Frac({ tk, box }: { tk: string; box: preact.ComponentChildren }) {
  const f = readFrac(tk);
  if (!f) return null;
  const part = (s: string) => (s === '?' ? box : s === '_' ? <span class="later-box" /> : s);
  return (
    <span class="frac">
      {f.whole !== null && <span class="frac-whole">{part(f.whole)}</span>}
      <span class="frac-stack">
        <span>{part(f.n)}</span>
        <span class="frac-bar" />
        <span>{part(f.d)}</span>
      </span>{' '}
    </span>
  );
}

/** How much room a sum takes on its card, in digits: a fraction is as wide as its widest part. */
function sumChars(tokens: readonly string[]): number {
  let n = 0;
  for (const tk of tokens) {
    const f = readFrac(tk);
    if (f) n += Math.max(f.n.length, f.d.length, 2) * 0.75 + (f.whole?.length ?? 0) + 1;
    else if (tk.startsWith('w:')) n += t(tk.slice(2) as Key).length * 0.55 + 1;
    else n += (tk === '?' || tk === '_' ? 2.5 : tk.length) + 1;
  }
  return n;
}

/** A sum with its answer box: after the sum, or in the place of the '?'. */
function SumLine({ v, box }: { v: StepView; box: preact.ComponentChildren }) {
  const asked = v.tokens.some(hasBox);
  if (v.step === 'cut') {
    // the box is the chunk to cut off, not the answer of the sum: a pair of scissors says so
    return (
      <span class="sum num" data-testid="sum" data-sum={v.tokens.join(' ')}>
        <svg class="cut-mark" viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
          <circle cx="12" cy="13" r="7" fill="none" stroke="currentColor" stroke-width="4" />
          <circle cx="12" cy="35" r="7" fill="none" stroke="currentColor" stroke-width="4" />
          <path
            d="M18 17 L44 36 M18 31 L44 12"
            fill="none"
            stroke="currentColor"
            stroke-width="4"
            stroke-linecap="round"
          />
        </svg>{' '}
        {box}
      </span>
    );
  }
  return (
    <span class="sum num" data-testid="sum" data-sum={v.tokens.join(' ')}>
      {v.tokens.map((tk, i) =>
        tk === '?' ? (
          <span key={`b${i}`}>{box}</span>
        ) : tk === '_' ? (
          <span key={`l${i}`}>
            <span class="later-box" />{' '}
          </span>
        ) : tk === 'rest' ? (
          <span key={`t${i}`} class="sum-word">
            {t('word.rest')}{' '}
          </span>
        ) : tk.startsWith('w:') ? (
          <span key={`t${i}`} class="sum-word">
            {t(tk.slice(2) as Key)}{' '}
          </span>
        ) : tk.startsWith('f:') ? (
          <Frac key={`f${i}`} tk={tk} box={box} />
        ) : (
          // a percent sign stands against its number
          <span key={`t${i}`}>{v.tokens[i + 1] === '%' ? tk : `${tk} `}</span>
        ),
      )}
      {!asked && (
        <>
          <span>= </span>
          {box}
        </>
      )}
    </span>
  );
}

export function Play({
  scene,
  onLeave,
  onDone,
  nextLabel = 'play.next',
}: {
  scene: PlayScene;
  onLeave: () => void;
  onDone: () => void;
  nextLabel?: Key;
}) {
  const l = layout.value;
  const v = scene.card.value;
  const typed = scene.typed.value;
  const busy = scene.busy.value;
  const done = scene.done.value;
  const dabs = scene.dabs.value;
  const verdict = scene.verdict.value;
  const hint = scene.hint.value;
  const line = caption.value;
  const land = l.orientation === 'landscape';
  const colour = CHAPTER_COLOUR[scene.page.chapter] ?? CHAPTER_COLOUR[1];

  const stipSize = land ? Math.min(96, l.bubble.h - 16) : Math.min(84, l.bubble.h - 10);
  const bubbleW = Math.max(120, l.bubble.w - stipSize * 1.15 - 12);

  const cutting = v?.step === 'cut';
  // a fraction stands two lines high
  const stacked = !!v?.skill && v.tokens.some((tk) => tk.startsWith('f:'));
  const extra = (hint ? hint.length * 30 + 6 : 0) + (v?.parent || cutting ? 34 : 0) + (stacked ? 30 : 0);
  const [scratch, setScratch] = useState(false);
  const canScratch = !!v && !done && v.tools.includes('scratch');
  const problem = v?.problem ?? '';
  scratchId.value = problem;
  // What was scribbled for a sum is thrown away when the sum leaves the page, and with the page itself: the
  // same sum coming back later gets a clean sheet.
  const lastProblem = useRef(problem);
  if (lastProblem.current !== problem) {
    scribbles.delete(lastProblem.current);
    lastProblem.current = problem;
  }
  useEffect(() => () => scribbles.clear(), []);
  const cardW = Math.min(l.work.w - 8, 350);
  const cardH = Math.min(l.work.h - 8, 104 + extra);
  // the sum of a skill can be anything: it is sized by how much there is of it
  const chars = v?.skill ? sumChars(v.tokens) : 0;
  const long = v ? (v.skill ? chars > 11 && chars <= 16 : v.tokens.join(' ').length > 9) : false;
  // a sum with a long word in it (English "remainder") is written smaller still
  const wordy = v
    ? v.skill
      ? chars > 16 && chars <= 22
      : v.tokens.includes('rest') && t('word.rest').length > 5
    : false;
  const tiny = chars > 22;
  // the size is a guess from the length; what still does not fit on the card is written as large as fits
  const cardRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const sum = cardRef.current?.querySelector<HTMLElement>('.sum');
    if (!sum) return;
    sum.style.fontSize = '';
    const room = cardW - 28;
    const wide = sum.offsetWidth;
    if (wide > room)
      sum.style.fontSize = `${Math.floor((parseFloat(getComputedStyle(sum).fontSize) * room) / wide)}px`;
  });
  // the row of stars starts clear of the button for leaving, which does not shrink with the page, and ends on the page
  const rowLeft = Math.max(78 * l.scale, 64);
  const rowWidth = (PAGE_W - 14) * l.scale - rowLeft;
  const starSize = Math.max(14, Math.min(34, (rowWidth + 3) / Math.max(1, dabs.planned) - 3));

  const box = (
    <span
      key={scene.shake.value}
      class={`answer-box ${verdict} ${scene.shake.value > 0 && verdict !== 'right' ? 'shook' : ''}`}
      data-testid="answer"
    >
      {typed !== '' ? typed : v?.shown ? <span class="ghost">{typedText(v.expected)}</span> : ''}
    </span>
  );

  return (
    <>
      <div
        class="abs dabs"
        style={{
          left: `${l.page.x + rowLeft}px`,
          top: `${l.page.y + 10 * l.scale}px`,
          width: `${rowWidth}px`,
        }}
        role="img"
        aria-label={t('play.stars', { filled: Math.floor(dabs.filled), planned: dabs.planned })}
        data-testid="dabs"
        data-filled={dabs.filled}
        data-planned={dabs.planned}
      >
        {Array.from({ length: dabs.planned }, (_, i) => (
          <Star key={i} n={i} size={starSize} filled={dabs.filled - i} colour={colour} />
        ))}
      </div>
      <div class="abs" style={{ left: `${l.page.x + 8}px`, top: `${l.page.y + 8}px` }}>
        <SkButton w={50} h={50} seed={9} r={12} label={t('play.leave')} testid="play-leave" onPress={onLeave}>
          <Icon name="back" size={28} />
        </SkButton>
      </div>

      <div class="abs play-talk" style={px(l.bubble)}>
        <button
          type="button"
          class="hit stip-btn"
          data-testid="stip"
          aria-label={t('play.hint')}
          disabled={busy || !v}
          onClick={() => scene.askStip()}
        >
          <Stip size={stipSize} mood={scene.mood.value} />
          {/* what makes him a button to the eye: he can be asked */}
          <span class="stip-ask num" aria-hidden="true">
            ?
          </span>
        </button>
        <Bubble w={bubbleW} h={l.bubble.h - 6} text={line?.text ?? ''} testid="caption" />
      </div>

      {v && !done && (
        <div
          key={v.problem}
          class="abs card-in"
          style={{
            left: `${l.work.x + (l.work.w - cardW) / 2}px`,
            top: `${l.work.y + (l.work.h - cardH) / 2}px`,
          }}
        >
          <SketchBox w={cardW} h={cardH} seed={21} tilt={-1.2}>
            <div
              ref={cardRef}
              class={`sum-card ${long ? 'long' : ''} ${wordy ? 'wordy' : ''} ${tiny ? 'tiny' : ''}`}
              data-step={v.step}
            >
              {(v.parent || cutting) && (
                <span class="sum-parent num" data-testid="sum-parent">
                  {(v.parent ?? v.tokens).join(' ')} = …
                </span>
              )}
              <SumLine v={v} box={box} />
              {hint && (
                <div class="hint-lines num" data-testid="hint">
                  {hint.map((h) => (
                    <span key={h}>{h}</span>
                  ))}
                </div>
              )}
            </div>
          </SketchBox>
        </div>
      )}

      {canScratch && (
        <div
          class="abs"
          style={{
            left: `${l.work.x + (l.work.w + cardW) / 2 - 34}px`,
            top: `${l.work.y + (l.work.h - cardH) / 2 - 22}px`,
          }}
        >
          <SkButton
            w={48}
            h={48}
            seed={31}
            r={12}
            label={t('play.scratch')}
            testid="scratch"
            onPress={() => {
              scene.useScratch();
              setScratch(true);
            }}
          >
            <Icon name="pen" size={26} />
          </SkButton>
        </div>
      )}
      {canScratch && scratch && v && (
        <Scratch key={v.problem} rect={l.page} onClose={() => setScratch(false)} />
      )}

      {done ? (
        <div
          class="abs play-next"
          style={px({ x: l.numpad.x, y: l.numpad.y, w: l.numpad.w, h: l.numpad.h })}
          data-testid="play-done"
          data-cut-short={done.cutShort}
        >
          <SkButton
            w={Math.min(l.numpad.w, 280)}
            h={92}
            seed={31}
            fill="#8fdc78"
            label={t(nextLabel)}
            testid="play-next"
            onPress={onDone}
          >
            <span class="next-label">{t(nextLabel)}</span>
          </SkButton>
        </div>
      ) : (
        <Numpad
          layout={l}
          labels={{ del: t('numpad.delete'), ok: t('numpad.ok'), comma: t('numpad.comma') }}
          onComma={v?.comma ? () => scene.comma() : null}
          disabled={busy || !v}
          canOk={typed.length > 0 || !!v?.shown}
          pulse={scene.pulse.value}
          onDigit={(d) => scene.digit(d)}
          onDelete={() => scene.del()}
          onOk={() => {
            // the sheet lies over the page: it goes away so that what the answer does can be seen
            setScratch(false);
            scene.ok();
          }}
        />
      )}
    </>
  );
}
