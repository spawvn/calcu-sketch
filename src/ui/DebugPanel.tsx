/**
 * The debug panel (`?debug`). For the builder and the parent, not the player, so it is in English only.
 * Its device report is what gets sent back after the first try on the real iPad.
 */
import { useEffect, useState } from 'preact/hooks';
import type { Stage } from '../engine/stage';
import { deviceReport } from '../platform/device';
import { speak } from '../platform/speech';

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;left:-999px;top:0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

export function DebugPanel({ stage, extra }: { stage: Stage; extra?: preact.ComponentChildren }) {
  const [open, setOpen] = useState(false);
  const [report, setReport] = useState('');
  const [note, setNote] = useState('');

  const refresh = () => {
    void deviceReport(stage).then(setReport);
  };
  useEffect(() => {
    if (open) refresh();
  }, [open]);

  if (!open) {
    return (
      <button type="button" class="debug-toggle hit" data-testid="debug-open" onClick={() => setOpen(true)}>
        debug
      </button>
    );
  }
  return (
    <div class="debug hit" data-testid="debug-panel">
      <h2>Debug</h2>
      <div class="row">
        <button type="button" onClick={refresh}>
          Refresh report
        </button>
        <button
          type="button"
          data-testid="debug-copy"
          onClick={() => {
            void copyText(report).then((ok) =>
              setNote(ok ? 'Copied.' : 'Could not copy: select the text below instead.'),
            );
          }}
        >
          Copy report
        </button>
        <button
          type="button"
          onClick={() =>
            void speak('Psst! Hier beneden. Nee, lager. Ik ben de stip. Zes keer zeven is tweeënveertig.', {
              lang: 'nl',
              pitch: 1.4,
              rate: 1.05,
            })
          }
        >
          Speech test NL
        </button>
        <button
          type="button"
          onClick={() =>
            void speak("Psst! Down here. No, lower. I'm the dot. Six times seven is forty-two.", {
              lang: 'en',
              pitch: 1.4,
              rate: 1.05,
            })
          }
        >
          Speech test EN
        </button>
        <button type="button" onClick={() => setOpen(false)}>
          Close
        </button>
      </div>
      {extra}
      {note && <p>{note}</p>}
      <pre data-testid="device-report">{report}</pre>
    </div>
  );
}
