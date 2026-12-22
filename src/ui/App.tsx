import { useState } from 'preact/hooks';
import { debugOn, layout } from '../app/state';
import { PAGE_H, PAGE_W } from '../core/layout';
import type { Stage } from '../engine/stage';
import { t } from '../i18n';
import type { DemoScene } from '../scenes/demo';
import { DebugPanel } from './DebugPanel';
import { Numpad } from './Numpad';
import { SketchBox } from './Sketchy';

/** The shell: a page, a sum card and a numpad. The game's own screens replace this from Milestone 3 on. */
export function App({ stage, scene }: { stage: Stage; scene: DemoScene }) {
  const l = layout.value;
  const [typed, setTyped] = useState('');
  const cardW = Math.min(l.work.w - 8, 330);
  const cardH = Math.min(l.work.h - 8, 130);
  return (
    <>
      <div
        class="abs"
        style={{
          left: `${l.work.x + (l.work.w - cardW) / 2}px`,
          top: `${l.work.y + (l.work.h - cardH) / 2}px`,
        }}
      >
        <SketchBox w={cardW} h={cardH} seed={21} tilt={-2}>
          <span class="sum num" data-testid="sum">
            6 × 7 =
            <span class="answer-box" data-testid="answer">
              {typed}
            </span>
          </span>
        </SketchBox>
      </div>
      <Numpad
        layout={l}
        labels={{ del: t('numpad.delete'), ok: t('numpad.ok') }}
        canOk={typed.length > 0}
        onDigit={(d) => setTyped((v) => (v.length < 3 ? v + d : v))}
        onDelete={() => setTyped((v) => v.slice(0, -1))}
        onOk={() => {
          const n = Number(typed);
          scene.revealAt(120 + ((n * 137) % (PAGE_W - 240)), 140 + ((n * 211) % (PAGE_H - 280)));
          setTyped('');
        }}
      />
      {debugOn && <DebugPanel stage={stage} />}
    </>
  );
}
