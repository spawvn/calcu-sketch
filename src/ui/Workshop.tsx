/** Beside the Monster Workshop: draw a monster, say how big it is, take it on. */
import { benchMonster, tamedMonsters } from '../app/flow';
import { go } from '../app/nav';
import { drawingsRev, monsters, newMonster } from '../app/services';
import { layout } from '../app/state';
import { isEmpty } from '../draw/model';
import { type Key, t } from '../i18n';
import { BackButton } from './BackButton';
import { SkButton } from './Button';
import { Icon } from './Icons';
import { useReadOut } from './read-out';
import { Bubble, Stip } from './Stip';

const SIZES = ['small', 'big', 'giant'] as const;
const FILLS = { small: '#d9f2c8', big: '#ffe9a8', giant: '#ffd0d6' } as const;

export function Workshop({ tamed }: { tamed?: string }) {
  const l = layout.value;
  const p = l.panel;
  const land = l.orientation === 'landscape';
  void drawingsRev.value;
  const monster = benchMonster();
  const line: Key = monster
    ? 'workshop.ready'
    : tamed
      ? 'workshop.tamed'
      : tamedMonsters().length
        ? 'workshop.again'
        : 'workshop.hello';
  useReadOut(t(line));
  // a monster that was wiped clean is drawn on again, so no empty ones pile up
  const draw = () => {
    const d = monster ?? monsters().find((m) => !m.alive && isEmpty(m)) ?? newMonster();
    go({ name: 'studio', id: d.id, kind: 'monster', prompt: 'studio.monster', back: { name: 'workshop' } });
  };
  const col = land ? Math.min(p.w - 40, 300) : Math.min(318, Math.round(p.w * 0.4));
  const gap = 8;
  const sw = Math.floor((col - gap * 2) / 3);
  // two rows of keys: draw the monster, and how big it is. The way back is the arrow on the page.
  const bh = land ? 68 : Math.max(52, Math.min(68, Math.floor((p.h - 16 - gap) / 2)));
  return (
    <>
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
        <Stip size={land ? 120 : 100} />
        <Bubble
          w={land ? Math.min(p.w - 20, 380) : Math.max(180, p.w - col - 150)}
          h={land ? 190 : Math.min(150, p.h - 16)}
          text={t(line)}
          testid="workshop-line"
        />
        <div class="workshop-keys" style={{ width: `${col}px`, gap: `${gap}px` }}>
          <SkButton
            w={col}
            h={bh}
            seed={71}
            fill="#fff3b0"
            label={t(monster ? 'workshop.redraw' : 'workshop.draw')}
            testid="workshop-draw"
            onPress={draw}
          >
            <span class="workshop-key">
              <Icon name="pen" size={Math.min(38, bh - 20)} />
              <span class="btn-text">{t(monster ? 'workshop.redraw' : 'workshop.draw')}</span>
            </span>
          </SkButton>
          <div class="workshop-sizes" style={{ gap: `${gap}px` }}>
            {SIZES.map((size, i) => (
              <SkButton
                key={size}
                w={sw}
                h={bh}
                seed={72 + i}
                fill={FILLS[size]}
                label={t(`workshop.size.${size}` as Key)}
                testid={`workshop-${size}`}
                disabled={!monster}
                onPress={() => monster && go({ name: 'play', page: `workshop-${size}`, foe: monster.id })}
              >
                <span class="btn-text">{t(`workshop.size.${size}` as Key)}</span>
              </SkButton>
            ))}
          </div>
        </div>
      </div>
      <BackButton onPress={() => go({ name: 'back' })} />
    </>
  );
}
