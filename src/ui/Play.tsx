/** What sits around a page being played: the dabs of paint, Stip and his bubble, the sum, and the numpad. */
import { layout } from '../app/state';
import { caption } from '../app/talk';
import { PAGE_W, type Rect } from '../core/layout';
import type { StepView } from '../core/session';
import { type Key, t } from '../i18n';
import { CHAPTER_COLOUR } from '../scenes/art/polder';
import type { PlayScene } from '../scenes/play';
import { SkButton } from './Button';
import { Icon } from './Icons';
import { Numpad } from './Numpad';
import { SketchBox } from './Sketchy';
import { Bubble, Stip } from './Stip';

const px = (r: Rect) => ({ left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });

/** A sum with its answer box: after the sum, or in the place of the '?'. */
function SumLine({ v, box }: { v: StepView; box: preact.ComponentChildren }) {
  const asked = v.tokens.includes('?');
  return (
    <span class="sum num" data-testid="sum" data-sum={v.tokens.join(' ')}>
      {v.tokens.map((tk, i) =>
        tk === '?' ? <span key={`b${i}`}>{box}</span> : <span key={`t${i}`}>{tk} </span>,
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

  const extra = (hint ? hint.length * 30 + 6 : 0) + (v?.parent ? 34 : 0);
  const cardW = Math.min(l.work.w - 8, 350);
  const cardH = Math.min(l.work.h - 8, 104 + extra);
  const long = v ? v.tokens.join(' ').length > 9 : false;
  const dabSize = Math.max(14, Math.min(30, ((PAGE_W - 170) * l.scale) / Math.max(1, dabs.planned) - 6));

  const box = (
    <span
      key={scene.shake.value}
      class={`answer-box ${verdict} ${scene.shake.value > 0 && verdict !== 'right' ? 'shook' : ''}`}
      data-testid="answer"
    >
      {typed !== '' ? typed : v?.shown ? <span class="ghost">{v.expected}</span> : ''}
    </span>
  );

  return (
    <>
      <div
        class="abs dabs"
        style={{
          left: `${l.page.x + 78 * l.scale}px`,
          top: `${l.page.y + 10 * l.scale}px`,
          width: `${(PAGE_W - 92) * l.scale}px`,
        }}
        role="img"
        aria-label={t('play.dabs', { filled: Math.floor(dabs.filled), planned: dabs.planned })}
        data-testid="dabs"
        data-filled={dabs.filled}
        data-planned={dabs.planned}
      >
        {Array.from({ length: dabs.planned }, (_, i) => (
          <span
            key={i}
            class={`dab ${i + 1 <= dabs.filled ? 'full' : i < dabs.filled ? 'half' : ''}`}
            style={{ width: `${dabSize}px`, height: `${dabSize}px`, '--dab': colour }}
          />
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
        </button>
        <Bubble w={bubbleW} h={l.bubble.h - 6} text={line?.text ?? ''} testid="caption" />
      </div>

      {v && !done && (
        <div
          class="abs"
          style={{
            left: `${l.work.x + (l.work.w - cardW) / 2}px`,
            top: `${l.work.y + (l.work.h - cardH) / 2}px`,
          }}
        >
          <SketchBox w={cardW} h={cardH} seed={21} tilt={-1.2}>
            <div class={`sum-card ${long ? 'long' : ''}`} data-step={v.step}>
              {v.parent && (
                <span class="sum-parent num" data-testid="sum-parent">
                  {v.parent.join(' ')} = …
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
          labels={{ del: t('numpad.delete'), ok: t('numpad.ok') }}
          disabled={busy || !v}
          canOk={typed.length > 0 || !!v?.shown}
          pulse={scene.pulse.value}
          onDigit={(d) => scene.digit(d)}
          onDelete={() => scene.del()}
          onOk={() => scene.ok()}
        />
      )}
    </>
  );
}
