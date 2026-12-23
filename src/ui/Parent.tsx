/**
 * The parent page: behind a three-second press on the cover. For now it holds the two things a grown-up needs
 * before the first play session: backups, and what this iPad can do. The learning overview joins it later.
 */
import { useEffect, useState } from 'preact/hooks';
import { exportBackup, type ImportPreview, importBackup, previewBackup, undoImport } from '../app/backup';
import { firstScreen } from '../app/flow';
import { go } from '../app/nav';
import { dataTooNew, getStore, persisted, settings, updateSettings, writeFailed } from '../app/services';
import { layout } from '../app/state';
import { updateNow } from '../app/update';
import type { Stage } from '../engine/stage';
import { type Key, lang, t } from '../i18n';
import { APP_VERSION, deviceReport } from '../platform/device';
import { updateReady } from '../platform/pwa';
import { copyText } from '../platform/share';
import { listVoices, speak, type VoiceInfo } from '../platform/speech';
import { SkButton } from './Button';
import { Icon } from './Icons';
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

export function Parent({ stage }: { stage: Stage }) {
  const l = layout.value;
  const p = l.panel;
  const land = l.orientation === 'landscape';
  const [note, setNote] = useState('');
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [lastBackup, setLastBackup] = useState<number | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const [report, setReport] = useState('');
  const [voices, setVoices] = useState<VoiceInfo[]>([]);
  useEffect(() => {
    void listVoices().then(setVoices);
  }, []);

  const refresh = () => {
    const store = getStore();
    void store?.getMeta<number>('lastBackup').then((v) => setLastBackup(typeof v === 'number' ? v : null));
    void store?.getMeta<number>('lastImportSnapshot').then((v) => setCanUndo(typeof v === 'number'));
  };
  useEffect(() => {
    refresh();
    void deviceReport(stage).then(setReport);
  }, []);

  const kept = persisted.value;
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

        <h2 class="num">{t('parent.backup')}</h2>
        <p>{t('parent.backup.why')}</p>
        <p data-testid="last-backup">
          {lastBackup ? t('parent.backup.last', { when: when(lastBackup) }) : t('parent.backup.never')}
        </p>
        <div class="prow">
          <button
            type="button"
            class="pbtn"
            data-testid="backup-export"
            onClick={() =>
              void exportBackup().then((r) => {
                setNote(
                  t(
                    r === 'no-storage'
                      ? 'parent.backup.nostorage'
                      : r === 'cancelled'
                        ? 'parent.backup.cancelled'
                        : 'parent.backup.saved',
                  ),
                );
                refresh();
              })
            }
          >
            {t('parent.backup.export')}
          </button>
          <button
            type="button"
            class="pbtn"
            data-testid="backup-import"
            onClick={() =>
              void previewBackup().then((pv) => {
                setPreview(pv);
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
              onClick={() =>
                void undoImport().then((ok) => {
                  setNote(t(ok ? 'parent.import.undone' : 'parent.import.nothing'));
                  refresh();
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
                onClick={() =>
                  void importBackup(preview.save, 'add').then((r) => {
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
                    refresh();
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
                onClick={() =>
                  void importBackup(preview.save, 'replace').then((r) => {
                    setPreview(null);
                    setNote(t(r.how === 'replace' ? 'parent.import.replaced' : 'parent.import.nothing'));
                    refresh();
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
        {note && (
          <p class="pnote" data-testid="parent-note">
            {note}
          </p>
        )}

        <h2 class="num">{t('parent.language')}</h2>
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

        <h2 class="num">{t('parent.sound')}</h2>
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
        </div>
        {voices.length > 0 && (
          <label class="prow">
            {t('parent.sound.which')}
            <select
              class="pselect hit"
              data-testid="set-voice-name"
              value={settings.value.voiceName ?? ''}
              onChange={(e) => updateSettings({ voiceName: (e.target as HTMLSelectElement).value || null })}
            >
              <option value="">{t('parent.sound.auto')}</option>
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

        <h2 class="num">{t('parent.about')}</h2>
        <p data-testid="about-version">{t('parent.about.version', { version: APP_VERSION })}</p>
        <p data-testid="about-kept">
          {t(
            kept === true
              ? 'parent.about.kept.yes'
              : kept === false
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
            onClick={() =>
              void speak(t('parent.about.speech.line'), {
                lang: settings.value.lang ?? lang.value,
                pitch: 1.4,
                rate: 1.05,
                voiceName: settings.value.voiceName,
              })
            }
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
        </div>
        <h3 class="num">{t('parent.about.report')}</h3>
        <pre data-testid="about-report">{report}</pre>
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
          onPress={() => go(firstScreen())}
        >
          <Icon name="back" size={44} />
        </SkButton>
      </div>
    </>
  );
}
