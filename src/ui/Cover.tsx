/** The cover's panel: Stip says hello. The two doors are on the page; invisible buttons sit over them. */
import { useState } from 'preact/hooks';
import { INTRO, isReleased, modeReleased, openAdventure } from '../app/flow';
import { go } from '../app/nav';
import { backupDue, settings } from '../app/services';
import { layout } from '../app/state';
import type { Rect } from '../core/layout';
import { type Key, t } from '../i18n';
import { DOORS } from '../scenes/cover';
import { SkButton } from './Button';
import { Icon } from './Icons';
import { Bubble, Stip } from './Stip';

export function Cover() {
  const l = layout.value;
  const p = l.panel;
  const [said, setLine] = useState<Key | null>(null);
  const line: Key =
    said ?? (settings.value.intro === INTRO.cover && isReleased(0) ? 'cover.yours' : 'cover.hello');
  const onPage = (r: Rect) => ({
    left: `${l.page.x + r.x * l.scale}px`,
    top: `${l.page.y + r.y * l.scale}px`,
    width: `${r.w * l.scale}px`,
    height: `${r.h * l.scale}px`,
  });
  const bw = Math.min(p.w - 20, 380);
  const land = l.orientation === 'landscape';
  // the third way in, once the first ten minutes are behind the player: the bubble makes room for it
  const backDoor = modeReleased('club') && settings.value.intro >= INTRO.cover;
  return (
    <>
      <button
        type="button"
        class="abs hit hotspot"
        style={onPage(DOORS.adventure)}
        aria-label={t('cover.adventure')}
        data-testid="door-adventure"
        onClick={() => {
          if (!openAdventure()) setLine('cover.soon');
        }}
      />
      <button
        type="button"
        class="abs hit hotspot"
        style={onPage(DOORS.pages)}
        aria-label={t('cover.pages')}
        data-testid="door-pages"
        onClick={() => go({ name: 'pages' })}
      />
      <div
        class={`abs parent-door ${backupDue.value ? 'due' : ''}`}
        data-due={backupDue.value}
        style={{ right: '10px', bottom: '10px' }}
      >
        <SkButton
          w={52}
          h={52}
          seed={5}
          r={12}
          label={t('cover.parent')}
          testid="parent-door"
          hold={3000}
          onPress={() => go({ name: 'parent' })}
        >
          <Icon name="gear" size={30} />
        </SkButton>
      </div>
      <div
        class="abs cover-panel"
        style={{
          left: `${p.x}px`,
          top: `${p.y}px`,
          width: `${p.w}px`,
          height: `${p.h}px`,
          flexDirection: land ? 'column' : 'row',
        }}
      >
        <Stip size={land ? 150 : 120} />
        <Bubble
          w={land ? bw : Math.min(p.w - (backDoor ? 350 : 170), 460)}
          h={land ? 150 : 130}
          text={t(line)}
          testid="cover-line"
        />
        {backDoor && (
          <SkButton
            w={land ? Math.min(p.w - 40, 240) : 170}
            h={64}
            seed={16}
            fill="#fff3b0"
            label={t('cover.back')}
            testid="door-back"
            onPress={() => go({ name: 'back' })}
          >
            <span class="btn-small">{t('cover.back')}</span>
          </SkButton>
        )}
      </div>
    </>
  );
}
