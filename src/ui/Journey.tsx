/**
 * The maths journeys of groups 6 to 8 (docs/GROUPS.md §4): which group, the places of its journey, and the
 * pages of a place. Menus over a blank page, like the back of the sketchbook.
 */

import { useState } from 'preact/hooks';
import { openPlaces, pickGroup } from '../app/flow';
import { journey, openTrip, tripUnderWay } from '../app/game';
import { go } from '../app/nav';
import { layout } from '../app/state';
import { lineOf, placeOfPage, placesOf } from '../content/journeys';
import { GROUPS, pageOpen, pagesDone, placeStatus, starsOf } from '../core/journey';
import type { PageDef } from '../core/pages';
import { type Key, t } from '../i18n';
import { CHAPTER_COLOUR } from '../scenes/art/polder';
import { BackButton } from './BackButton';
import { SkButton } from './Button';
import { useReadOut } from './read-out';
import { Bubble, Stip } from './Stip';

/** The sign of a line of the program, and the colour of its tile. */
const LOOK: Record<string, { sign: string; fill: string }> = {
  numbers: { sign: '1000', fill: '#e6def4' },
  written: { sign: '+ −', fill: '#ffe0d4' },
  fractions: { sign: '½', fill: '#fff3b0' },
  decimals: { sign: '0,5', fill: '#dfe9fb' },
  percent: { sign: '%', fill: '#ffe0ec' },
  ratio: { sign: '1 : 4', fill: '#e2f4d8' },
  measure: { sign: 'cm', fill: '#dff3ee' },
  data: { sign: '', fill: '#ffe2bd' },
};

const GROUP_FILL: Record<number, string> = { 6: '#fff3b0', 7: '#dfe9fb', 8: '#ffe0ec' };

/** What a page is called: what its first skill is called, or "everything mixed" for the last page of a place. */
export const pageTitle = (page: PageDef): string =>
  page.kind === 'test' ? t('place.test') : t(`title.${page.skills?.own[0]?.skill ?? ''}` as Key);

/**
 * What the pages of a place are called on its tiles: a skill that has more than one page there gets a number
 * behind its name ("A percentage of an amount 2").
 */
export function pageTitles(pages: readonly PageDef[]): string[] {
  const titles = pages.map(pageTitle);
  const seen = new Map<string, number>();
  return titles.map((title) => {
    if (titles.filter((x) => x === title).length < 2) return title;
    const n = (seen.get(title) ?? 0) + 1;
    seen.set(title, n);
    return `${title} ${n}`;
  });
}

function Badge({ line, size, text }: { line: string; size: number; text?: string }) {
  const sign = text ?? LOOK[line]?.sign ?? '';
  return (
    <span
      class="trip-badge num"
      style={{
        width: `${size}px`,
        height: `${size}px`,
        fontSize: `${size * (sign.length > 3 ? 0.3 : sign.length > 1 ? 0.4 : 0.58)}px`,
      }}
    >
      {sign || (
        <svg viewBox="0 0 40 40" width={size * 0.62} height={size * 0.62} aria-hidden="true">
          <path d="M6 34V20h7v14zM17 34V8h7v26zM28 34V15h7v19z" fill="currentColor" />
        </svg>
      )}
    </span>
  );
}

function Stars({ n, size }: { n: number; size: number }) {
  return (
    <span class="trip-stars" data-stars={n} aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <svg key={i} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
          <path
            d="M12 2.5l2.9 6.2 6.6.8-4.9 4.6 1.3 6.6L12 17.4l-5.9 3.3 1.3-6.6L2.5 9.5l6.6-.8z"
            fill={i < n ? '#ffc93c' : 'none'}
            stroke="#221d2b"
            stroke-width="1.6"
            stroke-linejoin="round"
            opacity={i < n ? 1 : 0.3}
          />
        </svg>
      ))}
    </span>
  );
}

/** Stip with what he says, and the buttons under (or beside) him. */
function Side({
  line,
  testid,
  children,
}: {
  line: string;
  testid: string;
  children?: preact.ComponentChildren;
}) {
  useReadOut(line);
  const l = layout.value;
  const p = l.panel;
  const land = l.orientation === 'landscape';
  return (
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
        w={land ? Math.min(p.w - 20, 380) : Math.min(p.w - 330, 400)}
        h={land ? 190 : 124}
        text={line}
        testid={testid}
      />
      <div class="trip-buttons">{children}</div>
    </div>
  );
}

const pageBox = () => {
  const l = layout.value;
  return {
    left: `${l.page.x}px`,
    top: `${l.page.y}px`,
    width: `${l.page.w}px`,
    height: `${l.page.h}px`,
  };
};

/** Which group of school? Asked once, and to be changed whenever the player likes. */
export function GroupPicker({ back }: { back: 'journey' | 'parent' | null }) {
  const l = layout.value;
  const now = journey.value;
  const w = Math.min(l.page.w - 60, 560);
  const h = Math.min(150, (l.page.h - 130) / 3 - 20);
  return (
    <>
      <div class="abs back-pages" data-testid="group-picker" style={{ ...pageBox(), gap: '20px' }}>
        <h1 class="back-head">{t('group.title')}</h1>
        {GROUPS.map((g) => (
          <SkButton
            key={g}
            w={w}
            h={h}
            seed={70 + g}
            r={22}
            fill={GROUP_FILL[g]}
            active={now.chosen && now.group === g}
            label={t('group.n', { n: g })}
            testid={`group-${g}`}
            onPress={() => pickGroup(g, back)}
          >
            <span class="back-tile">
              <Badge line="" size={Math.min(72, h * 0.6)} text={String(g)} />
              <span class="back-words">
                <span class="back-title" style={{ fontSize: `${Math.min(30, h * 0.3)}px` }}>
                  {t('group.n', { n: g })}
                </span>
                <span class="back-sub" style={{ fontSize: `${Math.min(21, h * 0.2)}px` }}>
                  {t(`group.sub.${g}` as Key)}
                </span>
              </span>
            </span>
          </SkButton>
        ))}
      </div>
      <Side line={t(now.chosen ? 'group.line.switch' : 'group.line')} testid="group-line" />
      <BackButton
        onPress={() =>
          go(back === 'parent' ? { name: 'parent' } : back ? { name: 'journey' } : { name: 'cover' })
        }
      />
    </>
  );
}

/** The places of the journey of the player's group: one for every line of the program. */
export function Journey() {
  const l = layout.value;
  const land = l.orientation === 'landscape';
  const state = journey.value;
  const places = openPlaces(state.group);
  const cols = places.length > 4 ? 2 : 1;
  const rows = Math.ceil(places.length / cols);
  const gap = 14;
  const w = Math.min((l.page.w - 50 - (cols - 1) * gap) / cols, cols === 1 ? 600 : 420);
  const h = Math.min(150, (l.page.h - 120) / Math.max(3, rows) - gap);
  const done = pagesDone(places, state);
  const side = land ? Math.min(l.panel.w - 40, 240) : 150;
  return (
    <>
      <div class="abs back-pages" data-testid="journey" data-group={state.group} style={pageBox()}>
        <h1 class="back-head">{t('journey.title', { n: state.group })}</h1>
        <div class="trip-grid" style={{ gridTemplateColumns: `repeat(${cols}, ${w}px)`, gap: `${gap}px` }}>
          {places.map((p, i) => {
            const st = placeStatus(p, state);
            return (
              <SkButton
                key={p.id}
                w={w}
                h={h}
                seed={80 + i}
                r={22}
                fill={LOOK[p.line]?.fill ?? '#fffdf6'}
                label={t(`line.${p.line}` as Key)}
                testid={`place-${p.line}`}
                onPress={() => go({ name: 'place', id: p.id })}
              >
                <span class="back-tile trip-tile">
                  <Badge line={p.line} size={Math.min(66, h * 0.58)} />
                  <span class="back-words">
                    <span class="back-title" style={{ fontSize: `${Math.min(26, h * 0.26)}px` }}>
                      {t(`line.${p.line}` as Key)}
                    </span>
                    <span
                      class="back-sub"
                      style={{ fontSize: `${Math.min(20, h * 0.2)}px` }}
                      data-testid={`place-${p.line}-sub`}
                    >
                      {t(st.finished ? 'journey.place.done' : 'journey.place.sub', {
                        done: st.done,
                        total: st.total,
                      })}
                    </span>
                  </span>
                </span>
              </SkButton>
            );
          })}
        </div>
      </div>
      <Side
        line={
          done === 0
            ? t('journey.hello')
            : done === 1
              ? t('journey.hello.one')
              : t('journey.hello.on', { n: done })
        }
        testid="journey-line"
      >
        <SkButton
          w={side}
          h={60}
          seed={17}
          fill={GROUP_FILL[state.group]}
          label={t('journey.switch')}
          testid="journey-switch"
          onPress={() => go({ name: 'group', back: 'journey' })}
        >
          <span class="btn-small">{t('journey.switch')}</span>
        </SkButton>
      </Side>
      <BackButton onPress={() => go({ name: 'cover' })} />
    </>
  );
}

/** The pages of a place. They open one after another; a finished page shows its stars and can be done again. */
export function Place({ id, done }: { id: string; done?: string }) {
  /** The page the player asked for while another lies half painted: Stip's question is about this one. */
  const [wanted, setWanted] = useState<string | null>(null);
  const l = layout.value;
  const land = l.orientation === 'landscape';
  const state = journey.value;
  const place = placesOf(state.group).find((p) => p.id === id) ?? openPlaces(state.group)[0];
  if (!place) return null;
  const st = placeStatus(place, state);
  const cols = place.pages.length > 5 ? 2 : 1;
  const rows = Math.ceil(place.pages.length / cols);
  const gap = 10;
  const w = Math.min((l.page.w - 44 - (cols - 1) * gap) / cols, cols === 1 ? 600 : 440);
  const h = Math.min(104, (l.page.h - 110) / Math.max(4, rows) - gap);
  const colour = CHAPTER_COLOUR[place.pages[0]?.chapter ?? 0] ?? '#ffc93c';
  const open = openTrip();
  const carry = open && place.pages.some((p) => p.id === open) ? open : null;
  const next = carry ?? st.next;
  const nextNo = next ? place.pages.findIndex((p) => p.id === next) + 1 : 0;
  const doneNo = done ? place.pages.findIndex((p) => p.id === done) + 1 : 0;
  const line =
    doneNo > 0
      ? t(st.finished || doneNo === place.pages.length ? 'place.done.last' : 'place.done', { n: doneNo })
      : t(st.finished ? 'place.hello.all' : 'place.hello');
  const side = land ? Math.min(l.panel.w - 40, 240) : 170;
  const titles = pageTitles(place.pages);
  const nextKey: Key = carry ? 'place.carry' : nextNo === 1 ? 'place.first' : 'place.next';
  // A journey has one page in hand. Beginning another while that one is half painted would put it back to its
  // start without a word, so Stip asks first: nothing a player has done is lost by a slip of the finger.
  const half = tripUnderWay();
  const asking = half && wanted && wanted !== half.id ? wanted : null;
  const begin = (page: string) => {
    if (half && half.id !== page) setWanted(page);
    else go({ name: 'play', page });
  };
  // Its name as its own place shows it, and where that is when it is not here: two places can each have a page
  // of the same name. The page may even be one of another group, since the group can be changed at any time.
  const halfPlace = half ? placeOfPage(half.id) : null;
  const sure = (): string => {
    if (!half) return '';
    const i = halfPlace ? halfPlace.pages.findIndex((p) => p.id === half.id) : -1;
    const what = (halfPlace && pageTitles(halfPlace.pages)[i]) ?? pageTitle(half);
    if (!halfPlace || halfPlace.id === place.id) return t('place.sure', { what });
    const where = t('place.title', { line: t(`line.${lineOf(halfPlace)}` as Key), n: halfPlace.group });
    return t('place.sure.far', { what, where });
  };
  // a page of another group is not on any place of this journey: after it the player comes back to this place
  const carryOn = () => {
    if (!half) return;
    const away = halfPlace && halfPlace.group !== state.group;
    go({ name: 'play', page: half.id, ...(away ? { home: place.id } : {}) });
  };
  return (
    <>
      <div
        class="abs back-pages"
        data-testid="place"
        data-place={place.id}
        style={{ ...pageBox(), gap: '12px' }}
      >
        <h1 class="back-head">
          {t('place.title', { line: t(`line.${lineOf(place)}` as Key), n: place.group })}
        </h1>
        <div class="trip-grid" style={{ gridTemplateColumns: `repeat(${cols}, ${w}px)`, gap: `${gap}px` }}>
          {place.pages.map((p, i) => {
            const can = pageOpen(place, state, p.id);
            const mark = state.done[p.id];
            const title = titles[i] ?? pageTitle(p);
            return (
              <SkButton
                key={p.id}
                w={w}
                h={h}
                seed={90 + i}
                r={18}
                fill={mark ? '#eef8e6' : can ? '#fffdf6' : '#ece9e2'}
                active={p.id === next}
                disabled={!can}
                label={t(can ? 'place.page' : 'place.locked', { n: i + 1, what: title })}
                testid={`page-${p.id}`}
                onPress={() => begin(p.id)}
              >
                <span class="back-tile trip-page" data-open={can} data-done={!!mark}>
                  <span
                    class="trip-no num"
                    style={{
                      width: `${Math.min(52, h * 0.56)}px`,
                      height: `${Math.min(52, h * 0.56)}px`,
                      fontSize: `${Math.min(28, h * 0.32)}px`,
                      background: can ? colour : '#cfcbc3',
                    }}
                  >
                    {i + 1}
                  </span>
                  <span class="back-words">
                    <span class="trip-name" style={{ fontSize: `${Math.min(21, h * 0.23)}px` }}>
                      {title}
                    </span>
                    {mark && <Stars n={starsOf(mark)} size={Math.min(22, h * 0.24)} />}
                  </span>
                </span>
              </SkButton>
            );
          })}
        </div>
      </div>
      <Side line={asking ? sure() : line} testid="place-line">
        {asking && half ? (
          <>
            <SkButton
              w={side}
              h={72}
              seed={18}
              fill="#8fdc78"
              label={t('place.sure.carry')}
              testid="place-sure-carry"
              onPress={carryOn}
            >
              <span class="btn-small">{t('place.sure.carry')}</span>
            </SkButton>
            <SkButton
              w={side}
              h={64}
              seed={19}
              label={t('place.sure.begin')}
              testid="place-sure-begin"
              onPress={() => go({ name: 'play', page: asking })}
            >
              <span class="btn-small">{t('place.sure.begin')}</span>
            </SkButton>
          </>
        ) : (
          next && (
            <SkButton
              w={side}
              h={72}
              seed={18}
              fill="#8fdc78"
              label={t(nextKey, { n: nextNo })}
              testid="place-next"
              onPress={() => begin(next)}
            >
              <span class="btn-small">{t(nextKey, { n: nextNo })}</span>
            </SkButton>
          )
        )}
      </Side>
      <BackButton onPress={() => go({ name: 'journey' })} />
    </>
  );
}
