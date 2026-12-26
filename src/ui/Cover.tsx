/** The cover's panel: Stip says hello. The two doors are on the page; invisible buttons sit over them. */
import { useEffect, useState } from 'preact/hooks';
import { INTRO, isReleased, journeyReleased, modeReleased, openAdventure, openJourney } from '../app/flow';
import { journey } from '../app/game';
import { go } from '../app/nav';
import { backupDue, settings, updateSettings } from '../app/services';
import { layout } from '../app/state';
import type { Rect } from '../core/layout';
import { type Key, t } from '../i18n';
import { audioClock } from '../platform/audio';
import { DOORS } from '../scenes/cover';
import { SkButton } from './Button';
import { Icon } from './Icons';
import { useReadOut } from './read-out';
import { Bubble, Stip } from './Stip';

/** Stip says hello out loud once: the player comes past the cover many times a day. */
let greeted = false;

export function Cover() {
  const l = layout.value;
  const p = l.panel;
  const [said, setLine] = useState<Key | null>(null);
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
  // and the fourth: the maths journey of the player's group
  void journey.value;
  const tripDoor = journeyReleased() && settings.value.intro >= INTRO.cover;
  const doors = (backDoor ? 1 : 0) + (tripDoor ? 1 : 0);
  // until a group is picked, Stip points the journey out: its button is small beside the two doors
  const line: Key =
    said ??
    (settings.value.intro === INTRO.cover && isReleased(0)
      ? 'cover.yours'
      : tripDoor && !journey.value.chosen
        ? 'cover.journey.new'
        : 'cover.hello');
  useReadOut(line === 'cover.hello' && greeted ? null : t(line));
  useEffect(() => {
    // before the first touch there is no sound, and that hello was not heard
    if (line === 'cover.hello' && audioClock() === 'running') greeted = true;
  }, [line]);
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
      {/* the music is the player's to switch: one tap, beside the door for grown-ups */}
      <div class="abs" style={{ right: '72px', bottom: '10px' }}>
        <SkButton
          w={52}
          h={52}
          seed={8}
          r={12}
          fill={settings.value.music ? '#fff3b0' : undefined}
          active={settings.value.music}
          label={t('cover.music')}
          testid="music-toggle"
          onPress={() => updateSettings({ music: !settings.value.music })}
        >
          <Icon name={settings.value.music ? 'note' : 'noteOff'} size={30} />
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
          w={land ? bw : Math.min(p.w - (doors ? 350 : 170), 460)}
          h={land ? 150 : 130}
          text={t(line)}
          testid="cover-line"
        />
        {doors > 0 && (
          <div class="trip-buttons">
            {tripDoor && (
              <SkButton
                w={land ? Math.min(p.w - 40, 240) : 170}
                h={land ? 64 : 58}
                seed={19}
                fill="#bfe6ff"
                label={t('cover.journey')}
                testid="door-journey"
                onPress={() => openJourney()}
              >
                <span class="btn-small">{t('cover.journey')}</span>
              </SkButton>
            )}
            {backDoor && (
              <SkButton
                w={land ? Math.min(p.w - 40, 240) : 170}
                h={land ? 64 : 58}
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
        )}
      </div>
    </>
  );
}
