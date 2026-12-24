/**
 * The parent page: behind a three-second press on the cover (docs/PLAN.md §4.5). The learning overview comes
 * first (src/ui/Progress.tsx), then the settings, the backups, what this iPad can do, and the two switches
 * that change the story: chapter unlock and start over.
 */
import { useEffect, useState } from 'preact/hooks';
import {
  exportBackup,
  exportKept,
  type ImportPreview,
  importBackup,
  lastImportCopy,
  listKept,
  peekKept,
  previewBackup,
  restoreKept,
} from '../app/backup';
import { firstScreen, INTRO, journeyReleased } from '../app/flow';
import {
  chooseGroup,
  focusOn,
  journey,
  learner,
  setAllOpen,
  setLeftoversEarly,
  startAgain,
  story,
  tableKnown,
  tickTables,
  unlockTo,
} from '../app/game';
import { go } from '../app/nav';
import {
  backupDue,
  dataTooNew,
  getStore,
  persisted,
  settings,
  updateSettings,
  writeFailed,
} from '../app/services';
import { debugOn, layout } from '../app/state';
import { updateNow } from '../app/update';
import { chapterReached } from '../core/backpages';
import { GROUPS } from '../core/journey';
import type { SaveSummary } from '../core/savefile';
import type { Stage } from '../engine/stage';
import { type Key, lang, t } from '../i18n';
import { clipId } from '../i18n/clips';
import { APP_VERSION, deviceReport } from '../platform/device';
import { updateReady } from '../platform/pwa';
import { copyText } from '../platform/share';
import { ANY_VOICE, DEVICE_VOICE, listVoices, speak, type VoiceInfo } from '../platform/speech';
import type { SnapshotNote } from '../platform/storage';
import { playClips, recorded, voiceStored } from '../platform/voice';
import { lastSpeed, type SpeedResult, type SpeedScene } from '../scenes/speed';
import { SkButton } from './Button';
import { Icon } from './Icons';
import { Progress } from './Progress';
import { Bubble, Stip } from './Stip';

const when = (ms: number | string): string => {
  const d = new Date(ms);
  return Number.isNaN(d.getTime())
    ? '?'
    : d.toLocaleDateString(lang.value === 'nl' ? 'nl-NL' : 'en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
};

const TABLES = [2, 3, 4, 5, 6, 7, 8, 9] as const;
const RATES = [
  { v: 0.85, key: 'parent.sound.rate.slow' },
  { v: 1, key: 'parent.sound.rate.normal' },
  { v: 1.15, key: 'parent.sound.rate.quick' },
] as const;
const YAWNS = [0, 2, 3, 4, 5] as const;

/** The speed test's numbers in one sentence. */
export const speedLine = (r: SpeedResult): string =>
  t('parent.speed.result', {
    fps: Math.round(r.fps),
    median: r.median.toFixed(1),
    p95: r.p95.toFixed(1),
    late: (r.late * 100).toFixed(1),
    n: r.drawings,
  });

/** A copy that is about to be put back: what it is and what is inside. */
interface Asked {
  id: number;
  at: number;
  summary: SaveSummary | null;
  /** A copy from before a start-over: the drawings made since are kept when it is put back. */
  startOver: boolean;
}

export function Parent({ stage }: { stage: Stage }) {
  const l = layout.value;
  const p = l.panel;
  const land = l.orientation === 'landscape';
  const [note, setNote] = useState('');
  /** How the speech test ended. */
  const [spoke, setSpoke] = useState('');
  /** What a story switch did: said beside the switches, far below the backups. */
  const [storyNote, setStoryNote] = useState('');
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [lastBackup, setLastBackup] = useState<number | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [kept, setKept] = useState<SnapshotNote[]>([]);
  const [asked, setAsked] = useState<Asked | null>(null);
  const [sure, setSure] = useState<{ what: 'unlock'; chapter: number } | { what: 'start-over' } | null>(null);
  const [report, setReport] = useState('');
  const [voices, setVoices] = useState<VoiceInfo[]>([]);
  useEffect(() => {
    void listVoices().then(setVoices);
  }, []);
  // Stip's recorded voice: whether it has this language, and whether it is the one that talks now
  const own = recorded(lang.value);
  const ownNow = own && settings.value.voiceName === null;
  const stored = voiceStored.value;

  const refresh = () => {
    const store = getStore();
    void store?.getMeta<number>('lastBackup').then((v) => setLastBackup(typeof v === 'number' ? v : null));
    void store?.getMeta<number>('lastImportSnapshot').then((v) => setCanUndo(typeof v === 'number'));
    void listKept().then(setKept);
  };
  /** One thing at a time: the buttons are greyed while a backup, an import or a copy is at work. */
  const work = (job: () => Promise<void>): void => {
    if (busy) return;
    setBusy(true);
    void job().finally(() => {
      setBusy(false);
      refresh();
    });
  };
  const ask = async (id: number): Promise<void> => {
    const summary = await peekKept(id);
    const copy = (await listKept()).find((k) => k.id === id);
    setAsked({ id, at: copy?.at ?? Date.now(), summary, startOver: copy?.reason === 'start-over' });
    setNote('');
  };
  const jump = (id: string) => () => document.getElementById(id)?.scrollIntoView({ block: 'start' });
  const s = settings.value;
  const st = story.value;
  const focus = learner.value.focusTables;
  const reached = chapterReached(st);
  useEffect(() => {
    refresh();
    void deviceReport(stage).then(setReport);
  }, []);

  const promised = persisted.value;
  return (
    <>
      <div
        class="abs hit scroll parent"
        data-testid="parent"
        style={{
          left: `${l.page.x}px`,
          top: `${l.page.y}px`,
          width: `${l.page.w}px`,
          height: `${l.page.h}px`,
          padding: `${22 * l.scale + 6}px ${34 * l.scale + 8}px`,
        }}
      >
        <h1 class="num">{t('parent.title')}</h1>
        {dataTooNew.value && <p class="warn">{t('parent.about.toonew')}</p>}
        {writeFailed.value && <p class="warn">{t('parent.about.failed')}</p>}
        {backupDue.value && (
          <p class="warn" data-testid="backup-due">
            {t('parent.backup.due')}
          </p>
        )}
        <div class="prow pjump">
          {(
            [
              ['p-week', 'parent.week'],
              ...(journeyReleased() ? ([['p-journey', 'parent.journey']] as const) : []),
              ['p-grid', 'parent.grid'],
              ['p-settings', 'parent.settings'],
              ['p-backup', 'parent.backup'],
              ['p-about', 'parent.about'],
              ['p-story', 'parent.story'],
            ] as const
          ).map(([id, key]) => (
            <button key={id} type="button" class="pbtn quiet" onClick={jump(id)}>
              {t(key)}
            </button>
          ))}
        </div>

        <Progress />

        <h2 class="num" id="p-backup">
          {t('parent.backup')}
        </h2>
        <p>{t('parent.backup.why')}</p>
        <p data-testid="last-backup">
          {lastBackup ? t('parent.backup.last', { when: when(lastBackup) }) : t('parent.backup.never')}
        </p>
        <div class="prow">
          <button
            type="button"
            class="pbtn"
            data-testid="backup-export"
            disabled={busy}
            onClick={() =>
              work(async () => {
                const r = await exportBackup();
                setNote(
                  t(
                    r === 'no-storage'
                      ? 'parent.backup.nostorage'
                      : r === 'cancelled'
                        ? 'parent.backup.cancelled'
                        : 'parent.backup.saved',
                  ),
                );
              })
            }
          >
            {t('parent.backup.export')}
          </button>
          <button
            type="button"
            class="pbtn"
            data-testid="backup-import"
            disabled={busy}
            onClick={() =>
              work(async () => {
                setPreview(await previewBackup());
                setAsked(null);
                setNote('');
              })
            }
          >
            {t('parent.backup.import')}
          </button>
          {canUndo && (
            <button
              type="button"
              class="pbtn"
              data-testid="backup-undo"
              disabled={busy}
              onClick={() =>
                work(async () => {
                  const id = await lastImportCopy();
                  if (id === null) setNote(t('parent.import.nothing'));
                  else await ask(id);
                })
              }
            >
              {t('parent.backup.undo')}
            </button>
          )}
        </div>
        {preview && !preview.ok && (
          <p class="warn" data-testid="import-problem">
            {t(`parent.import.problem.${preview.problem}` as Key)}
          </p>
        )}
        {preview?.ok && (
          <div class="pbox" data-testid="import-preview">
            <p>
              {t('parent.import.inside', {
                drawings: preview.summary.drawings,
                answers: preview.summary.answers,
                when: when(preview.summary.exported),
              })}
            </p>
            <div class="pchoice">
              <button
                type="button"
                class="pbtn"
                data-testid="import-add"
                disabled={busy}
                onClick={() =>
                  work(async () => {
                    const r = await importBackup(preview.save, 'add');
                    setPreview(null);
                    setNote(
                      r.how === 'add'
                        ? t('parent.import.added', {
                            added: r.result.added,
                            replaced: r.result.replaced,
                            skipped: r.result.skipped,
                          })
                        : t('parent.import.nothing'),
                    );
                  })
                }
              >
                {t('parent.import.add')}
              </button>
              <span>{t('parent.import.add.why')}</span>
            </div>
            <div class="pchoice">
              <button
                type="button"
                class="pbtn danger"
                data-testid="import-replace"
                disabled={busy}
                onClick={() =>
                  work(async () => {
                    const r = await importBackup(preview.save, 'replace');
                    setPreview(null);
                    setNote(t(r.how === 'replace' ? 'parent.import.replaced' : 'parent.import.nothing'));
                  })
                }
              >
                {t('parent.import.replace')}
              </button>
              <span>{t('parent.import.replace.why')}</span>
            </div>
            <button
              type="button"
              class="pbtn quiet"
              data-testid="import-cancel"
              onClick={() => setPreview(null)}
            >
              {t('parent.import.cancel')}
            </button>
          </div>
        )}
        {asked && (
          <div class="pbox" data-testid="kept-ask">
            <p>
              {asked.summary
                ? t('parent.kept.ask', {
                    when: when(asked.at),
                    drawings: asked.summary.drawings,
                    answers: asked.summary.answers,
                  })
                : t('parent.kept.ask.unknown', { when: when(asked.at) })}
              {asked.startOver && ` ${t('parent.kept.ask.startover')}`}
            </p>
            <div class="prow">
              <button
                type="button"
                class="pbtn danger"
                data-testid="undo-yes"
                disabled={busy}
                onClick={() =>
                  work(async () => {
                    const ok = await restoreKept(asked.id);
                    setAsked(null);
                    setNote(t(ok ? 'parent.import.undone' : 'parent.import.nothing'));
                  })
                }
              >
                {t('parent.kept.back')}
              </button>
              <button
                type="button"
                class="pbtn quiet"
                data-testid="confirm-cancel"
                onClick={() => setAsked(null)}
              >
                {t('parent.import.cancel')}
              </button>
            </div>
          </div>
        )}
        {note && (
          <p class="pnote" data-testid="parent-note">
            {note}
          </p>
        )}
        {kept.length > 0 && (
          <>
            <h3 class="num">{t('parent.kept')}</h3>
            <p>{t('parent.kept.why')}</p>
            <ul class="plist" data-testid="kept">
              {kept.map((k) => (
                <li key={k.id} class="pkept">
                  <span>
                    {when(k.at)}: {t(`parent.kept.reason.${k.reason}` as Key)}
                  </span>
                  <button
                    type="button"
                    class="pbtn small"
                    data-testid={`kept-save-${k.id}`}
                    disabled={busy}
                    onClick={() =>
                      work(async () => {
                        const r = await exportKept(k.id);
                        setNote(
                          t(
                            r === 'no-storage'
                              ? 'parent.import.nothing'
                              : r === 'cancelled'
                                ? 'parent.backup.cancelled'
                                : 'parent.kept.saved',
                          ),
                        );
                      })
                    }
                  >
                    {t('parent.kept.save')}
                  </button>
                  <button
                    type="button"
                    class="pbtn small"
                    data-testid={`kept-back-${k.id}`}
                    disabled={busy}
                    onClick={() => work(() => ask(k.id))}
                  >
                    {t('parent.kept.back')}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        <fieldset class="pfield" disabled={busy}>
          <h2 class="num" id="p-settings">
            {t('parent.settings')}
          </h2>
          <h3 class="num">{t('parent.language')}</h3>
          <div class="prow">
            {(['nl', 'en'] as const).map((code) => (
              <button
                key={code}
                type="button"
                class={`pbtn ${lang.value === code ? 'on' : ''}`}
                data-testid={`lang-${code}`}
                aria-pressed={lang.value === code}
                onClick={() => updateSettings({ lang: code })}
              >
                {code === 'nl' ? 'Nederlands' : 'English'}
              </button>
            ))}
          </div>

          {journeyReleased() && (
            <>
              <h3 class="num">{t('parent.group.title')}</h3>
              <div class="prow">
                {GROUPS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    class={`pbtn ${journey.value.group === g ? 'on' : ''}`}
                    data-testid={`set-group-${g}`}
                    aria-pressed={journey.value.group === g}
                    onClick={() => chooseGroup(g)}
                  >
                    {t('group.n', { n: g })}
                  </button>
                ))}
                <button
                  type="button"
                  class={`pbtn ${journey.value.allOpen ? 'on' : ''}`}
                  data-testid="set-all-open"
                  aria-pressed={journey.value.allOpen}
                  onClick={() => setAllOpen(!journey.value.allOpen)}
                >
                  {t('parent.group.open')}
                </button>
              </div>
              <p>{t('parent.group.why')}</p>
              <p>{t('parent.group.open.why')}</p>
            </>
          )}

          <h3 class="num">{t('parent.sound')}</h3>
          <div class="prow">
            <button
              type="button"
              class={`pbtn ${settings.value.sound ? 'on' : ''}`}
              data-testid="set-sound"
              aria-pressed={settings.value.sound}
              onClick={() => updateSettings({ sound: !settings.value.sound })}
            >
              {t('parent.sound.effects')}
            </button>
            <button
              type="button"
              class={`pbtn ${settings.value.voice ? 'on' : ''}`}
              data-testid="set-voice"
              aria-pressed={settings.value.voice}
              onClick={() => updateSettings({ voice: !settings.value.voice })}
            >
              {t('parent.sound.voice')}
            </button>
            <button
              type="button"
              class={`pbtn ${settings.value.music ? 'on' : ''}`}
              data-testid="set-music"
              aria-pressed={settings.value.music}
              onClick={() => updateSettings({ music: !settings.value.music })}
            >
              {t('parent.sound.music')}
            </button>
          </div>
          <p data-testid="music-why">{t('parent.sound.music.why')}</p>
          {(voices.length > 0 || own) && (
            <label class="prow">
              {t('parent.sound.which')}
              <select
                class="pselect hit"
                data-testid="set-voice-name"
                value={settings.value.voiceName ?? ''}
                onChange={(e) => updateSettings({ voiceName: (e.target as HTMLSelectElement).value || null })}
              >
                {/* nothing picked: Stip's recorded voice where it has this language, else a voice of the device */}
                <option value="">{t(own ? 'parent.sound.own' : 'parent.sound.auto')}</option>
                {own && voices.length > 0 && <option value={ANY_VOICE}>{t('parent.sound.any')}</option>}
                {(debugOn || settings.value.voiceName === DEVICE_VOICE) && (
                  <option value={DEVICE_VOICE}>{t('parent.sound.device')}</option>
                )}
                {voices
                  .filter((v) => v.lang.toLowerCase().startsWith(lang.value))
                  .map((v) => (
                    <option key={v.name} value={v.name}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
              </select>
            </label>
          )}
          {settings.value.voiceName === DEVICE_VOICE && (
            <p data-testid="voice-device-why">{t('parent.sound.device.why')}</p>
          )}
          {ownNow && (
            <p data-testid="voice-own-why">
              {t('parent.sound.own.why')}{' '}
              {stored &&
                stored.lang === lang.value &&
                t(stored.have >= stored.total ? 'parent.sound.own.all' : 'parent.sound.own.stored', {
                  have: stored.have,
                  total: stored.total,
                })}
            </p>
          )}
          {/* a recording has one pace: only the device's voice can be told to read slower or quicker */}
          {!ownNow && (
            <div class="prow">
              <span class="plabel">{t('parent.sound.rate')}</span>
              {RATES.map((r) => (
                <button
                  key={r.v}
                  type="button"
                  class={`pbtn ${s.voiceRate === r.v ? 'on' : ''}`}
                  data-testid={`set-rate-${r.v}`}
                  aria-pressed={s.voiceRate === r.v}
                  onClick={() => updateSettings({ voiceRate: r.v })}
                >
                  {t(r.key)}
                </button>
              ))}
            </div>
          )}

          <h3 class="num">{t('parent.look')}</h3>
          <div class="prow">
            <button
              type="button"
              class={`pbtn ${s.leftHanded ? 'on' : ''}`}
              data-testid="set-left"
              aria-pressed={s.leftHanded}
              onClick={() => updateSettings({ leftHanded: !s.leftHanded })}
            >
              {t('parent.look.left')}
            </button>
            <button
              type="button"
              class={`pbtn ${s.calm ? 'on' : ''}`}
              data-testid="set-calm"
              aria-pressed={s.calm}
              onClick={() => updateSettings({ calm: !s.calm })}
            >
              {t('parent.look.calm')}
            </button>
            <button
              type="button"
              class={`pbtn ${s.notation ? 'on' : ''}`}
              data-testid="set-notation"
              aria-pressed={s.notation}
              onClick={() => updateSettings({ notation: !s.notation })}
            >
              {t('parent.look.notation')}
            </button>
          </div>
          <p>{t('parent.look.why')}</p>

          <h3 class="num">{t('parent.practice')}</h3>
          <p>{t('parent.practice.known')}</p>
          <div class="prow">
            {TABLES.map((n) => {
              const known = tableKnown(n);
              return (
                <button
                  key={n}
                  type="button"
                  class={`pbtn round ${known ? 'on' : ''}`}
                  data-testid={`know-${n}`}
                  aria-pressed={known}
                  disabled={known}
                  onClick={() => tickTables([n])}
                >
                  {n}
                </button>
              );
            })}
          </div>
          <p>{t('parent.practice.focus')}</p>
          <div class="prow">
            {TABLES.map((n) => {
              const on = focus.includes(n);
              return (
                <button
                  key={n}
                  type="button"
                  class={`pbtn round ${on ? 'on' : ''}`}
                  data-testid={`focus-${n}`}
                  aria-pressed={on}
                  onClick={() => focusOn(on ? focus.filter((x) => x !== n) : [...focus, n])}
                >
                  {n}
                </button>
              );
            })}
          </div>
          <p>{t('parent.practice.yawn')}</p>
          <div class="prow">
            {YAWNS.map((n) => (
              <button
                key={n}
                type="button"
                class={`pbtn ${s.yawnAfter === n ? 'on' : ''}`}
                data-testid={`set-yawn-${n}`}
                aria-pressed={s.yawnAfter === n}
                onClick={() => updateSettings({ yawnAfter: n })}
              >
                {n === 0 ? t('parent.practice.yawn.never') : t('parent.practice.yawn.n', { n })}
              </button>
            ))}
          </div>
          <div class="prow">
            <button
              type="button"
              class={`pbtn ${st.chapter6Early || st.ended ? 'on' : ''}`}
              data-testid="set-leftovers"
              aria-pressed={st.chapter6Early || st.ended}
              disabled={st.ended}
              onClick={() => setLeftoversEarly(!st.chapter6Early)}
            >
              {t('parent.practice.leftovers')}
            </button>
          </div>
          <p>{t('parent.practice.leftovers.why')}</p>
        </fieldset>

        <h2 class="num" id="p-about">
          {t('parent.about')}
        </h2>
        <p data-testid="about-version">{t('parent.about.version', { version: APP_VERSION })}</p>
        <p data-testid="about-kept">
          {t(
            promised === true
              ? 'parent.about.kept.yes'
              : promised === false
                ? 'parent.about.kept.no'
                : 'parent.about.kept.unknown',
          )}
        </p>
        <div class="prow">
          {updateReady.value && (
            <button type="button" class="pbtn" data-testid="about-update" onClick={() => void updateNow()}>
              {t('parent.about.update')}
            </button>
          )}
          <button
            type="button"
            class="pbtn"
            data-testid="about-speech"
            onClick={() => {
              // how the line ended is told too: the game waits for that end before it moves on
              const from = performance.now();
              setSpoke('');
              const line = t('parent.about.speech.line');
              const said = ownNow
                ? playClips(lang.value, [clipId(line)])
                : speak(line, {
                    lang: settings.value.lang ?? lang.value,
                    pitch: 1.4,
                    rate: 1.05,
                    voiceName: settings.value.voiceName,
                  });
              void said.then((how) =>
                setSpoke(
                  t(`parent.about.speech.${how}`, {
                    s: ((performance.now() - from) / 1000)
                      .toFixed(1)
                      .replace('.', lang.value === 'nl' ? ',' : '.'),
                  }),
                ),
              );
            }}
          >
            {t('parent.about.speech')}
          </button>
          <button
            type="button"
            class="pbtn"
            data-testid="about-copy"
            onClick={() =>
              void copyText(report).then((ok) =>
                setNote(t(ok ? 'parent.about.copied' : 'parent.about.notcopied')),
              )
            }
          >
            {t('parent.about.copy')}
          </button>
          <button type="button" class="pbtn" data-testid="speed-test" onClick={() => go({ name: 'speed' })}>
            {t('parent.speed')}
          </button>
        </div>
        {spoke && <p data-testid="about-speech-result">{spoke}</p>}
        {lastSpeed.value && <p data-testid="speed-last">{speedLine(lastSpeed.value)}</p>}
        <h3 class="num">{t('parent.about.report')}</h3>
        <pre data-testid="about-report">{report}</pre>

        <h2 class="num" id="p-story">
          {t('parent.story')}
        </h2>
        <p>{t('parent.unlock.why')}</p>
        <div class="prow">
          {[1, 2, 3, 4, 5].map((c) => (
            <button
              key={c}
              type="button"
              class={`pbtn ${reached === c ? 'on' : ''}`}
              data-testid={`unlock-${c}`}
              onClick={() => setSure({ what: 'unlock', chapter: c })}
            >
              {c}. {t(`place.${c}` as Key)}
            </button>
          ))}
        </div>
        <p>{t('parent.startover.why')}</p>
        <div class="prow">
          <button
            type="button"
            class="pbtn danger"
            data-testid="start-over"
            onClick={() => setSure({ what: 'start-over' })}
          >
            {t('parent.startover')}
          </button>
        </div>
        {sure && (
          <div class="pbox" data-testid="sure">
            <p>
              {sure.what === 'unlock'
                ? t('parent.unlock.sure', { place: t(`place.${sure.chapter}` as Key) })
                : t('parent.startover.sure')}
            </p>
            <div class="prow">
              <button
                type="button"
                class="pbtn danger"
                data-testid="sure-yes"
                disabled={busy}
                onClick={() =>
                  work(async () => {
                    if (sure.what === 'unlock') {
                      unlockTo(sure.chapter);
                      setStoryNote(t('parent.unlock.done', { place: t(`place.${sure.chapter}` as Key) }));
                    } else {
                      // once the first stamp is behind the player, the prologue's page counts as played
                      if (await startAgain(settings.peek().intro > INTRO.stamp)) {
                        updateSettings({
                          tricks: 1,
                          dailyDay: 0,
                          towerBest: 0,
                          homeworkDone: 0,
                          today: { day: 0, pages: 0 },
                          endingSeen: true,
                        });
                        setStoryNote(t('parent.startover.done'));
                      } else setStoryNote(t('parent.startover.nocopy'));
                    }
                    setSure(null);
                  })
                }
              >
                {sure.what === 'unlock' ? t('parent.unlock.yes') : t('parent.startover.yes')}
              </button>
              <button
                type="button"
                class="pbtn quiet"
                data-testid="sure-cancel"
                onClick={() => setSure(null)}
              >
                {t('parent.import.cancel')}
              </button>
            </div>
          </div>
        )}
        {storyNote && !sure && (
          <p class="pnote" data-testid="story-note">
            {storyNote}
          </p>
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
          h={land ? 130 : 120}
          text={t('parent.stip')}
        />
        <SkButton
          w={land ? Math.min(p.w - 40, 240) : 150}
          h={72}
          seed={12}
          label={t('common.back')}
          testid="back"
          disabled={busy}
          onPress={() => go(firstScreen())}
        >
          <Icon name="back" size={44} />
        </SkButton>
      </div>
    </>
  );
}

/** Beside the speed test: the seconds left, then the numbers, and the way back. */
export function SpeedPanel({ scene }: { scene: SpeedScene }) {
  const l = layout.value;
  const p = l.panel;
  const land = l.orientation === 'landscape';
  const res = scene.result.value;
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
        h={land ? 240 : 124}
        text={res ? speedLine(res) : t('parent.speed.running', { s: scene.left.value })}
        testid="speed-line"
      />
      <SkButton
        w={land ? Math.min(p.w - 40, 240) : 150}
        h={72}
        seed={12}
        label={t('common.back')}
        testid="back"
        onPress={() => go({ name: 'parent' })}
      >
        <Icon name="back" size={44} />
      </SkButton>
    </div>
  );
}
