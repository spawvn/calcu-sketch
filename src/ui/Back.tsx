/** The back of the sketchbook: the Creature Club, the daily page and the Leftovers; and the club's own panel. */
import {
  clubMembers,
  dailyDoneToday,
  dailyOpen,
  homeworkOpen,
  jokeOf,
  leftoversOpen,
  leftoversPage,
  modeReleased,
  tamedMonsters,
  towerOpen,
  workshopOpen,
} from '../app/flow';
import { clockNow, story, tower } from '../app/game';
import { type BackNews, go } from '../app/nav';
import { drawingsRev, settings } from '../app/services';
import { layout } from '../app/state';
import { CHAPTER_6_PAGES } from '../core/story';
import { type Key, t } from '../i18n';
import { type ClubScene, TRICKS } from '../scenes/club';
import { SkButton } from './Button';
import { Icon, type IconName } from './Icons';
import { Bubble, Stip } from './Stip';

/** What Stip says in the back pages, given what just happened there. */
function backLine(news: BackNews | undefined, dailyReady: boolean): string {
  const joke = t(jokeOf(clockNow().day));
  const known = settings.peek().tricks;
  if (news?.trick) {
    const trick = t(`trick.${TRICKS[Math.min(known, TRICKS.length) - 1]}` as Key);
    return `${t('back.daily.trick', { trick })} ${joke}`;
  }
  if (news?.daily) return `${t('back.daily.done')} ${joke}`;
  if (news?.tower !== undefined)
    return t(news.tower > 0 ? 'back.tower.done' : 'back.tower.done.zero', {
      n: news.tower,
      best: settings.peek().towerBest,
    });
  if (news?.leftovers)
    return t(
      story.peek().chapter6Done.length >= CHAPTER_6_PAGES.length
        ? 'back.leftovers.all'
        : 'back.leftovers.done',
    );
  return t(dailyReady ? 'back.hello.daily' : 'back.hello');
}

function Tile({
  w,
  h,
  seed,
  icon,
  title,
  sub,
  testid,
  fill,
  disabled,
  onPress,
}: {
  w: number;
  h: number;
  seed: number;
  icon: IconName;
  title: string;
  sub: string;
  testid: string;
  fill: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <SkButton
      w={w}
      h={h}
      seed={seed}
      r={22}
      fill={fill}
      label={title}
      testid={testid}
      disabled={disabled}
      onPress={onPress}
    >
      <span class="back-tile">
        <Icon name={icon} size={Math.min(64, h * 0.5)} />
        <span class="back-words">
          {/* on a short page the tiles are low: the words shrink with them */}
          <span class="back-title" style={{ fontSize: `${Math.min(28, h * 0.3)}px` }}>
            {title}
          </span>
          <span
            class="back-sub"
            style={{ fontSize: `${Math.min(21, h * 0.23)}px` }}
            data-testid={`${testid}-sub`}
          >
            {sub}
          </span>
        </span>
      </span>
    </SkButton>
  );
}

/** The back pages that have a tile, in the order they are listed. */
const TILES = ['club', 'daily', 'workshop', 'tower', 'homework', 'leftovers'] as const;

export function Back({ news }: { news?: BackNews }) {
  const l = layout.value;
  const p = l.panel;
  const land = l.orientation === 'landscape';
  const s = story.value;
  const set = settings.value;
  const creatures = Math.max(2, clubMembers().length);
  const dailyOn = dailyOpen();
  const dailyDone = dailyDoneToday();
  const restOn = leftoversOpen();
  const restDone = s.chapter6Done.length;
  void drawingsRev.value;
  const workshopOn = workshopOpen();
  const tamed = tamedMonsters().length;
  const towerOn = towerOpen();
  const climb = tower.value;
  const homeworkOn = homeworkOpen();
  // every released back page gets a tile: they share the height of the page
  const tiles = TILES.filter((m) => modeReleased(m)).length;
  const gap = tiles > 3 ? 12 : 18;
  const w = Math.min(l.page.w - 70 * l.scale - 20, 640);
  const h = Math.min(150, (l.page.h - 100) / Math.max(3, tiles) - gap);
  return (
    <>
      <div
        class="abs back-pages"
        data-testid="back-pages"
        style={{
          left: `${l.page.x}px`,
          top: `${l.page.y}px`,
          width: `${l.page.w}px`,
          height: `${l.page.h}px`,
          gap: `${gap}px`,
        }}
      >
        <h1 class="back-head">{t('back.title')}</h1>
        {modeReleased('club') && (
          <Tile
            w={w}
            h={h}
            seed={61}
            icon="life"
            fill="#fff3b0"
            title={t('back.club')}
            sub={t('back.club.sub', { n: creatures, k: Math.min(set.tricks, TRICKS.length) })}
            testid="back-club"
            onPress={() => go({ name: 'club' })}
          />
        )}
        {modeReleased('daily') && (
          <Tile
            w={w}
            h={h}
            seed={62}
            icon={dailyDone ? 'done' : 'surprise'}
            fill="#ffe0ec"
            title={t('back.daily')}
            sub={t(!dailyOn ? 'back.locked' : dailyDone ? 'back.daily.sub.done' : 'back.daily.sub')}
            testid="back-daily"
            disabled={!dailyOn || dailyDone}
            onPress={() => go({ name: 'play', page: 'daily' })}
          />
        )}
        {modeReleased('workshop') && (
          <Tile
            w={w}
            h={h}
            seed={64}
            icon="monster"
            fill="#e6def4"
            title={t('back.workshop')}
            sub={
              !workshopOn
                ? t('back.locked')
                : tamed
                  ? t('back.workshop.sub.n', { n: tamed })
                  : t('back.workshop.sub')
            }
            testid="back-workshop"
            disabled={!workshopOn}
            onPress={() => go({ name: 'workshop' })}
          />
        )}
        {modeReleased('tower') && (
          <Tile
            w={w}
            h={h}
            seed={65}
            icon="tower"
            fill="#dfe9fb"
            title={t('back.tower')}
            sub={
              !towerOn
                ? t('back.locked')
                : climb && !climb.ended && climb.height > 0
                  ? t('back.tower.sub.on', { n: climb.height })
                  : set.towerBest > 0
                    ? t('back.tower.sub.best', { n: set.towerBest })
                    : t('back.tower.sub')
            }
            testid="back-tower"
            disabled={!towerOn}
            onPress={() => go({ name: 'play', page: 'tower' })}
          />
        )}
        {modeReleased('homework') && (
          <Tile
            w={w}
            h={h}
            seed={66}
            icon="sheet"
            fill="#dff3ee"
            title={t('back.homework')}
            sub={
              !homeworkOn
                ? t('back.locked')
                : set.homeworkDone > 0
                  ? t('back.homework.sub.n', { n: set.homeworkDone })
                  : t('back.homework.sub')
            }
            testid="back-homework"
            disabled={!homeworkOn}
            onPress={() => go({ name: 'homework' })}
          />
        )}
        {modeReleased('leftovers') && (
          <Tile
            w={w}
            h={h}
            seed={63}
            icon={restDone >= CHAPTER_6_PAGES.length ? 'done' : 'plus'}
            fill="#ffe2bd"
            title={t('place.6')}
            sub={
              !restOn
                ? t('back.locked')
                : restDone >= CHAPTER_6_PAGES.length
                  ? t('back.leftovers.sub.done')
                  : t('back.leftovers.sub', { n: restDone + 1 })
            }
            testid="back-leftovers"
            disabled={!restOn}
            onPress={() => go({ name: 'play', page: leftoversPage() })}
          />
        )}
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
          w={land ? Math.min(p.w - 20, 380) : Math.min(p.w - 330, 400)}
          h={land ? 220 : 124}
          text={backLine(news, dailyOn && !dailyDone)}
          testid="back-line"
        />
        <SkButton
          w={land ? Math.min(p.w - 40, 240) : 150}
          h={72}
          seed={12}
          label={t('common.back')}
          testid="back"
          onPress={() => go({ name: 'cover' })}
        >
          <Icon name="back" size={44} />
        </SkButton>
      </div>
    </>
  );
}

/** Beside the Creature Club: what to do, the trick that was just done, and the way back. */
export function Club({ scene }: { scene: ClubScene }) {
  const l = layout.value;
  const p = l.panel;
  const land = l.orientation === 'landscape';
  const last = scene.last.value;
  const known = Math.min(scene.tricks, TRICKS.length);
  const line = last
    ? t('club.did', { trick: t(`trick.${last}` as Key) })
    : t(known >= TRICKS.length ? 'club.hello.all' : 'club.hello', { k: known, n: TRICKS.length });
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
        h={land ? 200 : 124}
        text={line}
        testid="club-line"
      />
      <SkButton
        w={land ? Math.min(p.w - 40, 240) : 150}
        h={72}
        seed={12}
        label={t('common.back')}
        testid="back"
        onPress={() => go({ name: 'back' })}
      >
        <Icon name="back" size={44} />
      </SkButton>
    </div>
  );
}
