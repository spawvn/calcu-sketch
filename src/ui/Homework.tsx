/**
 * Stip's homework (docs/PLAN.md §3.7): a worked division on ruled paper with one wrong line. The player taps
 * the line that is wrong, and types the number that should stand there. The paper is src/scenes/homework.ts.
 */
import { useSignal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { greetHomework, homework, openHomework, pickLine, typeNumber } from '../app/homework';
import { go } from '../app/nav';
import { layout } from '../app/state';
import { caption, say } from '../app/talk';
import { type Homework, type HomeworkLine, homeworkFixed } from '../core/backpages';
import type { Rect } from '../core/layout';
import { type Key, type Params, t } from '../i18n';
import { sfx } from '../platform/audio';
import { type HomeworkScene, HW_LEFT, HW_TOP, HW_WIDTH, rowHeight } from '../scenes/homework';
import { SkButton } from './Button';
import { Icon } from './Icons';
import { Numpad } from './Numpad';
import { SketchBox } from './Sketchy';
import { Bubble, Stip } from './Stip';

const px = (r: Rect) => ({ left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });

/** Why a line that was tapped is right: the check a player can do in their head. */
function whyRight(line: HomeworkLine): [Key, Params] {
  const n = line.tokens;
  if (line.kind === 'split') return ['homework.ok.split', { a: n[2] ?? '', b: n[4] ?? '', n: n[0] ?? '' }];
  if (line.kind === 'share') return ['homework.ok.share', { q: n[4] ?? '', d: n[2] ?? '', n: n[0] ?? '' }];
  return ['homework.ok.total', { n: line.written }];
}

export function HomeworkPanel({ scene }: { scene: HomeworkScene }) {
  const h = homework.value;
  if (!h) return null;
  // a new sheet starts with nothing typed and nothing ticked
  return <Sheet key={`${h.item}:${h.slip}:${h.wrongLine}`} h={h} scene={scene} />;
}

function Sheet({ h, scene }: { h: Homework; scene: HomeworkScene }) {
  const l = layout.value;
  const k = l.scale;
  const land = l.orientation === 'landscape';
  // a signal, not state: two keys pressed in one frame must both count
  const typing = useSignal('');
  const typed = typing.value;
  const [verdict, setVerdict] = useState<'' | 'wrong' | 'right'>('');
  const [shake, setShake] = useState(0);
  /** Lines that were tapped and are right: they get a tick, and are not asked about again. */
  const [ticked, setTicked] = useState<number[]>([]);
  const [mood, setMood] = useState<'happy' | 'oops' | 'wow'>('happy');
  const line = caption.value;

  const fixed = homeworkFixed(h);
  const rows = Math.max(h.lines.length, fixed.length);
  const row = rowHeight(rows);
  useEffect(() => scene.setRows(rows), [scene, rows]);
  // once the slip is put right, the lines under it are written again: they followed from the wrong number
  const lines = h.solved ? fixed : h.lines;
  const picked = h.picked !== null && !h.solved ? h.lines[h.picked] : undefined;

  const tap = (i: number) => {
    if (h.solved || h.picked !== null || ticked.includes(i)) return;
    for (const e of pickLine(i)) {
      if (e.type === 'found') {
        sfx('right');
        setMood('wow');
        say('homework.found');
      } else if (e.type === 'notThisLine') {
        sfx('pop');
        setTicked((was) => [...was, i]);
        setMood('happy');
        const tapped = h.lines[i];
        if (tapped) say(...whyRight(tapped));
      } else if (e.type === 'pointed') {
        sfx('hint');
        say('homework.pointed');
      }
    }
  };

  // the handlers read the sheet as it is now, not as it was when the page was last drawn
  const asking = (): boolean => {
    const now = homework.peek();
    return !!now && now.picked !== null && !now.solved;
  };
  const digit = (d: number) => {
    if (!asking() || typing.peek().length >= 4) return;
    typing.value = typing.peek() + String(d);
    setVerdict('');
    sfx('key');
  };
  const del = () => {
    if (typing.peek() === '') return;
    typing.value = typing.peek().slice(0, -1);
    sfx('del');
  };
  const confirm = () => {
    const now = typing.peek();
    const shown = homework.peek()?.shown ?? false;
    if (!asking() || (now === '' && !shown)) return;
    for (const e of typeNumber(now === '' ? h.right : Number(now))) {
      if (e.type === 'wrongNumber') {
        sfx('wrong');
        setVerdict('wrong');
        setShake((n) => n + 1);
        setMood('oops');
        typing.value = '';
        say('homework.wrong', { n: e.typed });
      } else if (e.type === 'shown') {
        sfx('hint');
        setVerdict('');
        say('homework.shown', { n: e.right });
      } else if (e.type === 'solved') {
        sfx('win');
        setVerdict('right');
        setMood('wow');
        typing.value = '';
        scene.cheer();
        say(e.firstTry ? 'homework.solved.first' : 'homework.solved', {
          n: h.whole,
          d: h.divisor,
          q: h.whole / h.divisor,
        });
      }
    }
  };
  const next = () => {
    scene.sweep();
    greetHomework(openHomework());
  };

  const stipSize = land ? Math.min(96, l.bubble.h - 16) : Math.min(84, l.bubble.h - 10);
  const bubbleW = Math.max(120, l.bubble.w - stipSize * 1.15 - 12);
  const cardW = Math.min(l.work.w - 8, 350);
  const cardH = Math.min(l.work.h - 8, 104);
  const at = (x: number, y: number) => ({ left: `${l.page.x + x * k}px`, top: `${l.page.y + y * k}px` });

  return (
    <>
      <div class="abs" style={{ left: `${l.page.x + 8}px`, top: `${l.page.y + 8}px` }}>
        <SkButton
          w={50}
          h={50}
          seed={9}
          r={12}
          label={t('common.back')}
          testid="back"
          onPress={() => go({ name: 'back' })}
        >
          <Icon name="back" size={28} />
        </SkButton>
      </div>

      <div
        class="abs hw-head"
        data-testid="homework"
        data-solved={h.solved}
        data-picked={h.picked ?? ''}
        style={{ ...at(HW_LEFT, 64), width: `${HW_WIDTH * k}px`, fontSize: `${46 * k}px` }}
      >
        <span class="hw-title">{t('homework.title')}</span>
        <span class="hw-sum num" data-testid="hw-sum">
          {h.whole} : {h.divisor} = {h.solved ? h.whole / h.divisor : '?'}
        </span>
      </div>
      <div
        class={`abs hw-note ${h.solved ? 'right' : ''}`}
        data-testid="hw-note"
        style={{ ...at(690, 70), fontSize: `${40 * k}px` }}
      >
        {t(h.solved ? 'homework.note.right' : 'homework.note.wrong')}
      </div>

      {lines.map((ln, i) => {
        const isPicked = !h.solved && h.picked === i;
        const rewritten = h.solved && i >= h.wrongLine;
        const isTicked = !h.solved && ticked.includes(i);
        return (
          <button
            key={`${i}${rewritten ? 'f' : ''}`}
            type="button"
            class={`abs hit hw-line hw-in num ${isPicked ? 'picked' : ''} ${rewritten ? 'fixed' : ''} ${
              isTicked ? 'ticked' : ''
            }`}
            data-testid={`hw-line-${i}`}
            data-line={ln.tokens.join(' ')}
            disabled={h.solved || h.picked !== null || isTicked}
            aria-label={ln.tokens.join(' ')}
            style={{
              ...at(HW_LEFT, HW_TOP + i * row),
              '--i': rewritten ? i - h.wrongLine : i,
              width: `${HW_WIDTH * k}px`,
              height: `${(row - 8) * k}px`,
              fontSize: `${Math.min(58, row * 0.58) * k}px`,
            }}
            onClick={() => tap(i)}
          >
            {ln.tokens.map((tk, j) =>
              j === ln.at && isPicked ? (
                <span key={j} class="hw-slip">
                  <s>{tk}</s>
                  <span class="hw-ask">?</span>
                </span>
              ) : j === ln.at && h.solved && i === h.wrongLine ? (
                <b key={j} class="hw-put-right" data-testid="hw-right">
                  {tk}
                </b>
              ) : (
                <span key={j}>{tk}</span>
              ),
            )}
            {isTicked && (
              <span class="hw-tick">
                <Icon name="done" size={Math.max(22, row * 0.42 * k)} />
              </span>
            )}
          </button>
        );
      })}
      {h.solved && (
        <div class="abs hw-star" style={{ ...at(770, 190), fontSize: `${150 * k}px` }} aria-hidden="true">
          <Icon name="surprise" size={150 * k} />
        </div>
      )}

      <div class="abs play-talk" style={px(l.bubble)}>
        <Stip size={stipSize} mood={mood} />
        <Bubble w={bubbleW} h={l.bubble.h - 6} text={line?.text ?? ''} testid="caption" />
      </div>

      {picked && (
        <div
          class="abs card-in"
          style={{
            left: `${l.work.x + (l.work.w - cardW) / 2}px`,
            top: `${l.work.y + (l.work.h - cardH) / 2}px`,
          }}
        >
          <SketchBox w={cardW} h={cardH} seed={21} tilt={-1.2}>
            <div class={`sum-card ${picked.tokens.join(' ').length > 9 ? 'long' : ''}`}>
              <span class="sum num" data-testid="sum" data-sum={picked.tokens.join(' ')}>
                {picked.tokens.map((tk, j) =>
                  j === picked.at ? (
                    <span
                      key={`b${shake}`}
                      class={`answer-box ${verdict} ${shake > 0 && verdict === 'wrong' ? 'shook' : ''}`}
                      data-testid="answer"
                    >
                      {typed !== '' ? typed : h.shown ? <span class="ghost">{h.right}</span> : ''}
                    </span>
                  ) : (
                    <span key={`t${j}`}>{tk} </span>
                  ),
                )}
              </span>
            </div>
          </SketchBox>
        </div>
      )}

      {h.solved ? (
        <div class="abs play-next" style={px(l.numpad)} data-testid="homework-done">
          <SkButton
            w={Math.min(l.numpad.w, 280)}
            h={92}
            seed={31}
            fill="#8fdc78"
            label={t('homework.next')}
            testid="homework-next"
            onPress={next}
          >
            <span class="next-label">{t('homework.next')}</span>
          </SkButton>
        </div>
      ) : (
        <Numpad
          layout={l}
          labels={{ del: t('numpad.delete'), ok: t('numpad.ok') }}
          disabled={!picked}
          canOk={typed.length > 0 || h.shown}
          onDigit={digit}
          onDelete={del}
          onOk={confirm}
        />
      )}
    </>
  );
}
