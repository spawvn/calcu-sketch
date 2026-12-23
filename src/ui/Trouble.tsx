import { useEffect, useState } from 'preact/hooks';
import { canUndoImport, exportBackup, undoImport } from '../app/backup';
import { playWithoutSaving, type Trouble as Why } from '../app/services';
import { type Key, t } from '../i18n';

/**
 * Shown instead of the game when what is kept on this device cannot be used as it is: the store will not
 * open, it was written by a newer version, or it cannot be read. Nothing is written while this is up, so
 * nothing can be lost by it. Everything on it is for a grown-up, except "try again".
 */
export function Trouble({ why }: { why: Why }) {
  const [note, setNote] = useState('');
  const [canUndo, setCanUndo] = useState(false);
  useEffect(() => {
    if (why === 'unreadable') void canUndoImport().then(setCanUndo, () => {});
  }, [why]);
  return (
    <div class="trouble" data-testid="trouble" data-why={why}>
      <div class="trouble-card">
        <h1>{t('trouble.title')}</h1>
        <p>{t(`trouble.${why}` as Key)}</p>
        <button type="button" class="pbtn" data-testid="trouble-retry" onClick={() => location.reload()}>
          {t('trouble.retry')}
        </button>
        {why !== 'cannot-open' && (
          <button
            type="button"
            class="pbtn"
            data-testid="trouble-backup"
            onClick={() =>
              void exportBackup().then(
                (r) => setNote(r === 'cancelled' || r === 'no-storage' ? '' : t('trouble.saved')),
                () => setNote(t('trouble.notsaved')),
              )
            }
          >
            {t('parent.backup.export')}
          </button>
        )}
        {canUndo && (
          <button
            type="button"
            class="pbtn"
            data-testid="trouble-undo"
            onClick={() => void undoImport().then((ok) => ok && location.reload())}
          >
            {t('parent.backup.undo')}
          </button>
        )}
        {why === 'cannot-open' && (
          <button type="button" class="pbtn quiet" data-testid="trouble-without" onClick={playWithoutSaving}>
            {t('trouble.without')}
          </button>
        )}
        {note && <p class="trouble-note">{note}</p>}
      </div>
    </div>
  );
}
