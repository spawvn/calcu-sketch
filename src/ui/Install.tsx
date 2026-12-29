/** Shown in a browser tab on a tablet: how to add the game to the home screen, where drawings are kept best. */
import { firstScreen } from '../app/flow';
import { go } from '../app/nav';
import { lookingAround } from '../app/services';
import { layout } from '../app/state';
import { type Key, lang, t } from '../i18n';
import { isAndroid } from '../platform/install';
import { SkButton } from './Button';
import { Icon } from './Icons';
import { Bubble, Stip } from './Stip';

export function Install() {
  const l = layout.value;
  const p = l.panel;
  const land = l.orientation === 'landscape';
  const pad = 40 * l.scale + 8;
  return (
    <>
      <div
        class="abs install"
        data-testid="install"
        style={{
          left: `${l.page.x}px`,
          top: `${l.page.y}px`,
          width: `${l.page.w}px`,
          height: `${l.page.h}px`,
          padding: `${pad}px`,
          // on a small page the words shrink along, so that all of them stay on it
          fontSize: `${Math.min(26, 39 * l.scale)}px`,
        }}
      >
        <h1 class="num">{t('install.title')}</h1>
        <ol>
          <li>
            <span class="step num">1</span>
            <span>{t('install.step1')}</span>
            {isAndroid() ? (
              <span class="num" aria-hidden="true" style={{ fontSize: '36px', lineHeight: 1 }}>
                ⋮
              </span>
            ) : (
              <Icon name="share" size={40} />
            )}
          </li>
          <li>
            <span class="step num">2</span>
            <span>{t('install.step2')}</span>
            <Icon name="plus" size={36} />
          </li>
          <li>
            <span class="step num">3</span>
            <span>{t('install.step3')}</span>
          </li>
        </ol>
        <p>{t('install.why')}</p>
        <div class="install-lang hit">
          {(['nl', 'en'] as const).map((code) => (
            <button
              key={code}
              type="button"
              class={lang.value === code ? 'on' : ''}
              data-testid={`install-lang-${code}`}
              onClick={() => {
                lang.value = code;
              }}
            >
              {code === 'nl' ? 'Nederlands' : 'English'}
            </button>
          ))}
        </div>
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
        <Stip size={land ? 130 : 110} />
        <Bubble
          w={land ? Math.min(p.w - 20, 380) : Math.min(p.w - 420, 380)}
          h={land ? 150 : 130}
          text={t('install.stip')}
        />
        <SkButton
          w={land ? Math.min(p.w - 40, 280) : 240}
          h={64}
          seed={17}
          label={t('install.look')}
          testid="install-look"
          onPress={() => {
            // on Android a tab keeps what is drawn in it, and the installed game finds it there
            lookingAround.value = !isAndroid();
            go(firstScreen());
          }}
        >
          <span class="btn-text">{t('install.look')}</span>
        </SkButton>
      </div>
    </>
  );
}

/** A strip along the bottom for somebody who is only looking around in a browser tab. */
export function Ribbon({ text = 'install.ribbon' }: { text?: Key }) {
  return (
    <div class="ribbon" data-testid={text === 'install.ribbon' ? 'ribbon' : 'ribbon-unsaved'}>
      {t(text)}
    </div>
  );
}
