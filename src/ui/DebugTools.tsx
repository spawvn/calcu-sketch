/**
 * Extra buttons in the debug panel: jump between screens, and the backup tools until the parent page has them.
 * English only, like the rest of the panel.
 */
import { useState } from 'preact/hooks';
import { exportBackup, type ImportPreview, importBackup, previewBackup, undoImport } from '../app/backup';
import { go } from '../app/nav';

export function DebugTools() {
  const [note, setNote] = useState('');
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  return (
    <>
      <div class="row" style={{ marginTop: '8px' }}>
        <button type="button" data-testid="debug-cover" onClick={() => go({ name: 'cover' })}>
          Cover
        </button>
        <button type="button" data-testid="debug-demo" onClick={() => go({ name: 'demo' })}>
          Shell demo
        </button>
        <button type="button" data-testid="debug-install" onClick={() => go({ name: 'install' })}>
          Install page
        </button>
        {(['hero', 'helper', 'name'] as const).map((id) => (
          <button
            key={id}
            type="button"
            data-testid={`debug-draw-${id}`}
            onClick={() =>
              go({ name: 'studio', id, kind: id, prompt: `studio.${id}`, back: { name: 'cover' } })
            }
          >
            Draw {id}
          </button>
        ))}
      </div>
      <div class="row" style={{ marginTop: '8px' }}>
        <button
          type="button"
          data-testid="debug-export"
          onClick={() => void exportBackup().then((r) => setNote(`Backup: ${r}`))}
        >
          Export backup
        </button>
        <button
          type="button"
          data-testid="debug-import"
          onClick={() =>
            void previewBackup().then((p) => {
              setPreview(p);
              setNote(p ? '' : 'No file chosen.');
            })
          }
        >
          Import backup…
        </button>
        <button
          type="button"
          data-testid="debug-undo-import"
          onClick={() => void undoImport().then((ok) => setNote(ok ? 'Import undone.' : 'Nothing to undo.'))}
        >
          Undo last import
        </button>
      </div>
      {preview && !preview.ok && <p data-testid="import-problem">Cannot read this file: {preview.problem}</p>}
      {preview?.ok && (
        <div data-testid="import-preview">
          <p>
            In this backup: {preview.summary.drawings} drawings ({preview.summary.alive} alive),{' '}
            {preview.summary.answers} answers, saved {preview.summary.exported} by version{' '}
            {preview.summary.app}.
          </p>
          <div class="row">
            <button
              type="button"
              data-testid="import-add"
              onClick={() =>
                void importBackup(preview.save, 'add').then((r) => {
                  setPreview(null);
                  setNote(
                    r.how === 'add'
                      ? `Added ${r.result.added}, replaced ${r.result.replaced}, already here ${r.result.skipped}.`
                      : 'Nothing was imported.',
                  );
                })
              }
            >
              Add the drawings
            </button>
            <button
              type="button"
              data-testid="import-replace"
              onClick={() =>
                void importBackup(preview.save, 'replace').then((r) => {
                  setPreview(null);
                  setNote(r.how === 'replace' ? 'Everything replaced.' : 'Nothing was imported.');
                })
              }
            >
              Replace everything
            </button>
            <button type="button" onClick={() => setPreview(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {note && <p data-testid="debug-note">{note}</p>}
    </>
  );
}
