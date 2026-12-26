import { useState } from 'preact/hooks';
import { afterPage, afterStudio, isWorkshopPage, leaveToMap } from '../app/flow';
import { leavePage, session } from '../app/game';
import { go } from '../app/nav';
import { showing } from '../app/screens';
import { lookingAround, removeDrawing, trouble, writeFailed } from '../app/services';
import { debugOn, layout } from '../app/state';
import { PAGE_H, PAGE_W } from '../core/layout';
import { type Drawing, isBlank } from '../draw/model';
import type { Stage } from '../engine/stage';
import { t } from '../i18n';
import type { ClubScene } from '../scenes/club';
import type { CutScene } from '../scenes/cutscene';
import type { DemoScene } from '../scenes/demo';
import type { GalleryScene } from '../scenes/gallery';
import type { HomeworkScene } from '../scenes/homework';
import type { MapScene } from '../scenes/map';
import type { PlayScene } from '../scenes/play';
import type { SpeedScene } from '../scenes/speed';
import type { StudioScene } from '../scenes/studio';
import { Back, Club } from './Back';
import { Cover } from './Cover';
import { DebugPanel } from './DebugPanel';
import { DebugTools } from './DebugTools';
import { Gallery } from './Gallery';
import { HomeworkPanel } from './Homework';
import { Install, Ribbon } from './Install';
import { GroupPicker, Journey, Place } from './Journey';
import { Numpad } from './Numpad';
import { Pages } from './Pages';
import { Parent, SpeedPanel } from './Parent';
import { Play } from './Play';
import { SketchBox } from './Sketchy';
import { Cutscene, Lang, MapPanel } from './Story';
import { Studio } from './Studio';
import { Trouble } from './Trouble';
import { Workshop } from './Workshop';

/**
 * A free page nothing was ever drawn on is not kept; one that was cleared keeps its way back. The same goes for
 * a monster nobody drew.
 */
function dropBlank(d: Drawing): void {
  if ((d.kind === 'free' || d.kind === 'monster') && isBlank(d)) removeDrawing(d.id);
}

/** Whatever belongs to the screen that is showing, plus the debug panel when it is asked for. */
export function App({ stage }: { stage: Stage }) {
  if (trouble.value) return <Trouble why={trouble.value} />;
  const sh = showing.value;
  if (!sh) return null;
  const s = sh.screen;
  return (
    <>
      {s.name === 'cover' && <Cover />}
      {s.name === 'pages' && <Pages />}
      {s.name === 'install' && <Install />}
      {s.name === 'parent' && <Parent stage={stage} />}
      {s.name === 'studio' && (
        <Studio
          key={s.id}
          scene={sh.scene as StudioScene}
          prompt={s.prompt}
          creature={
            s.kind === 'hero' ||
            s.kind === 'helper' ||
            s.kind === 'monster' ||
            (sh.scene as StudioScene).drawing.alive
          }
          onDone={() => {
            dropBlank((sh.scene as StudioScene).drawing);
            afterStudio(s);
          }}
          // A drawing the player opened can be left as it was. One the story asks for has only the tick: the
          // story goes on with it.
          onBack={
            s.back.name === 'pages' || s.back.name === 'workshop'
              ? () => {
                  const scene = sh.scene as StudioScene;
                  scene.putBack();
                  dropBlank(scene.drawing);
                  go(s.back);
                }
              : null
          }
        />
      )}
      {s.name === 'play' && (
        <Play
          key={`${s.page}:${s.wake ?? s.foe ?? ''}`}
          scene={sh.scene as PlayScene}
          onLeave={() => {
            // the arrow on a finished page is "turn the page": what comes after a page must not hang on one button
            if (session.peek()?.finished) return afterPage(s.page, s.home);
            leavePage();
            leaveToMap(s.page, s.home);
          }}
          onDone={() => afterPage(s.page, s.home)}
          nextLabel={
            s.page === 'mini'
              ? 'play.back'
              : isWorkshopPage(s.page)
                ? 'workshop.back'
                : s.page === 'tower'
                  ? 'tower.back'
                  : 'play.next'
          }
        />
      )}
      {s.name === 'back' && <Back news={s.news} />}
      {s.name === 'group' && <GroupPicker back={s.back} />}
      {s.name === 'journey' && <Journey />}
      {s.name === 'place' && <Place key={s.id} id={s.id} done={s.done} />}
      {s.name === 'club' && <Club scene={sh.scene as ClubScene} />}
      {s.name === 'workshop' && <Workshop tamed={s.tamed} />}
      {s.name === 'homework' && <HomeworkPanel scene={sh.scene as HomeworkScene} />}
      {s.name === 'speed' && <SpeedPanel scene={sh.scene as SpeedScene} />}
      {s.name === 'lang' && <Lang />}
      {s.name === 'scene' && <Cutscene key={s.id} scene={sh.scene as CutScene} />}
      {s.name === 'map' && <MapPanel scene={sh.scene as MapScene} />}
      {s.name === 'demo' && <Shell scene={sh.scene as DemoScene} />}
      {s.name === 'gallery' && <Gallery scene={sh.scene as GalleryScene} />}
      {lookingAround.value && s.name !== 'install' && <Ribbon />}
      {writeFailed.value && !lookingAround.value && <Ribbon text="ribbon.unsaved" />}
      {debugOn && <DebugPanel stage={stage} extra={<DebugTools />} />}
    </>
  );
}

/** The first shell: a page, a sum card and a numpad. Kept behind `?debug&screen=demo` for the layout checks. */
function Shell({ scene }: { scene: DemoScene }) {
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
    </>
  );
}
