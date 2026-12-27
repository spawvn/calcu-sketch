/** The panels of the story's own screens: the language choice, a piece of story, and the map. */
import { firstScreen, modeReleased, startPage } from '../app/flow';
import { go } from '../app/nav';
import { updateSettings } from '../app/services';
import { layout } from '../app/state';
import { caption } from '../app/talk';
import type { Rect } from '../core/layout';
import { t } from '../i18n';
import type { CutScene } from '../scenes/cutscene';
import type { MapScene } from '../scenes/map';
import { BackButton } from './BackButton';
import { BossBubble, bossSpeaks } from './BossBubble';
import { SkButton } from './Button';
import { Bubble, Stip } from './Stip';

/** The very first screen: Nederlands or English? Nothing else is asked before the story starts. */
export function Lang() {
  const l = layout.value;
  const w = Math.min(340, l.page.w - 60);
  const pick = (lang: 'nl' | 'en') => () => {
    updateSettings({ lang });
    go(firstScreen());
  };
  return (
    <div
      class="abs first"
      style={{ left: `${l.page.x}px`, top: `${l.page.y}px`, width: `${l.page.w}px`, height: `${l.page.h}px` }}
    >
      <div class="first-title num">Calcu-Sketch</div>
      <Stip size={120} />
      <SkButton
        w={w}
        h={96}
        seed={3}
        fill="#ffe0d4"
        label="Nederlands"
        testid="first-nl"
        onPress={pick('nl')}
      >
        <span class="first-lang">Nederlands</span>
      </SkButton>
      <SkButton w={w} h={96} seed={4} fill="#d9ecff" label="English" testid="first-en" onPress={pick('en')}>
        <span class="first-lang">English</span>
      </SkButton>
      {/* For a player who comes back: on a new iPad, or after the game was removed. No language is chosen yet. */}
      <SkButton
        w={w}
        h={82}
        seed={6}
        label="Al eerder gespeeld? Reservekopie terugzetten · Played before? Restore a backup"
        testid="first-backup"
        onPress={() => go({ name: 'parent' })}
      >
        <span class="first-backup">
          Al eerder gespeeld? Reservekopie terugzetten
          <br />
          Played before? Restore a backup
        </span>
      </SkButton>
    </div>
  );
}

function Talk({
  panel,
  land,
  children,
}: {
  panel: Rect;
  land: boolean;
  children?: preact.ComponentChildren;
}) {
  const line = caption.value;
  const bw = land ? Math.min(panel.w - 16, 380) : Math.min(panel.w - 330, 520);
  return (
    <div
      class="abs story-panel"
      style={{
        left: `${panel.x}px`,
        top: `${panel.y}px`,
        width: `${panel.w}px`,
        height: `${panel.h}px`,
        flexDirection: land ? 'column' : 'row',
      }}
    >
      <Stip size={land ? 130 : 100} />
      {bossSpeaks() ? (
        // his place stays open, so that the buttons under it do not jump
        <div
          style={{ width: `${Math.max(180, bw)}px`, height: `${land ? 190 : Math.min(150, panel.h - 12)}px` }}
        />
      ) : (
        <Bubble
          w={Math.max(180, bw)}
          h={land ? 190 : Math.min(150, panel.h - 12)}
          text={line?.text ?? ''}
          testid="caption"
        />
      )}
      <div class="story-buttons" style={{ flexDirection: land ? 'row' : 'column' }}>
        {children}
      </div>
    </div>
  );
}

/** A piece of story: Stip's line, a big "next", a small "skip". A tap on the page goes on too. */
export function Cutscene({ scene }: { scene: CutScene }) {
  const l = layout.value;
  const land = l.orientation === 'landscape';
  const there = scene.at.value >= 0;
  return (
    <>
      <BossBubble />
      <Talk panel={l.panel} land={land}>
        <SkButton
          w={150}
          h={70}
          seed={12}
          fill="#8fdc78"
          label={t('scene.next')}
          testid="scene-next"
          disabled={!there}
          onPress={() => scene.next()}
        >
          <span class="btn-text">{t('scene.next')}</span>
        </SkButton>
        <SkButton
          w={130}
          h={50}
          seed={13}
          label={t('scene.skip')}
          testid="scene-skip"
          onPress={() => scene.finish()}
        >
          <span class="btn-small">{t('scene.skip')}</span>
        </SkButton>
      </Talk>
    </>
  );
}

export function MapPanel({ scene }: { scene: MapScene }) {
  const l = layout.value;
  const land = l.orientation === 'landscape';
  const n = scene.current;
  const size = 96 * l.scale;
  // the panel holds where else there is to go; the way back to the cover is the arrow in the corner of the page
  const bw = land ? Math.min(l.panel.w - 16, 310) : 150;
  return (
    <>
      {n && (
        <button
          type="button"
          class="abs hit hotspot"
          style={{
            left: `${l.page.x + n.x * l.scale - size / 2}px`,
            top: `${l.page.y + n.y * l.scale - size / 2}px`,
            width: `${size}px`,
            height: `${size}px`,
          }}
          aria-label={t('map.next')}
          data-testid="map-next"
          data-page={n.id}
          data-open={scene.canGo}
          onClick={() => {
            if (scene.canGo) startPage(n.id);
          }}
        />
      )}
      <Talk panel={l.panel} land={land}>
        <SkButton
          w={bw}
          h={60}
          seed={14}
          label={t('map.pages')}
          testid="map-pages"
          onPress={() => go({ name: 'pages' })}
        >
          <span class="btn-small">{t('map.pages')}</span>
        </SkButton>
        {modeReleased('club') && (
          <SkButton
            w={bw}
            h={land ? 52 : 60}
            seed={17}
            fill="#fff3b0"
            label={t('cover.back')}
            testid="map-back"
            onPress={() => go({ name: 'back' })}
          >
            <span class="btn-small">{t('cover.back')}</span>
          </SkButton>
        )}
      </Talk>
      <BackButton label={t('map.cover')} testid="map-cover" onPress={() => go({ name: 'cover' })} />
    </>
  );
}
