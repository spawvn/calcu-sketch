/**
 * The device report: what this tablet actually supports, as plain text that can be copied and sent.
 * It contains nothing about the player: no drawings, no answers, no names.
 */
import type { Stage } from '../engine/stage';
import { audioClock } from './audio';
import { isStandalone, readInsets } from './insets';
import { musicState } from './music';
import { listVoices } from './speech';

export interface PenStats {
  pens: number;
  touches: number;
  pressureMin: number;
  pressureMax: number;
  tiltSeen: boolean;
  maxSamplesPerEvent: number;
  predicted: boolean;
  lastKind: string;
}

export const penStats: PenStats = {
  pens: 0,
  touches: 0,
  pressureMin: 1,
  pressureMax: 0,
  tiltSeen: false,
  maxSamplesPerEvent: 0,
  predicted: false,
  lastKind: '-',
};

/** Watches raw pointer events, so the report can say what the pen really sends. */
export function watchPointers(): void {
  const on = (e: PointerEvent) => {
    penStats.lastKind = e.pointerType;
    if (e.pointerType === 'pen') {
      if (e.type === 'pointerdown') penStats.pens++;
      if (e.pressure > 0) {
        penStats.pressureMin = Math.min(penStats.pressureMin, e.pressure);
        penStats.pressureMax = Math.max(penStats.pressureMax, e.pressure);
      }
      if (e.tiltX !== 0 || e.tiltY !== 0) penStats.tiltSeen = true;
    } else if (e.pointerType === 'touch' && e.type === 'pointerdown') penStats.touches++;
    if (e.type === 'pointermove') {
      if (typeof e.getCoalescedEvents === 'function') {
        penStats.maxSamplesPerEvent = Math.max(penStats.maxSamplesPerEvent, e.getCoalescedEvents().length);
      }
      if (typeof e.getPredictedEvents === 'function' && e.getPredictedEvents().length > 0)
        penStats.predicted = true;
    }
  };
  for (const t of ['pointerdown', 'pointermove'] as const)
    window.addEventListener(t, on, { capture: true, passive: true });
}

declare const __APP_VERSION__: string;
export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';

export async function deviceReport(stage: Stage): Promise<string> {
  const lines: string[] = [];
  const add = (k: string, v: unknown) => lines.push(`${k}: ${String(v)}`);
  const nav = navigator;
  add('Calcu-Sketch', APP_VERSION);
  add('User agent', nav.userAgent);
  add('Platform', `${nav.platform}, touch points ${nav.maxTouchPoints}`);
  add('Language', `${nav.language} (${(nav.languages ?? []).join(', ')})`);
  add(
    'Window',
    `${window.innerWidth} × ${window.innerHeight} points, pixel ratio ${window.devicePixelRatio}`,
  );
  add('Screen', `${screen.width} × ${screen.height}`);
  const ins = readInsets();
  add('Safe-area insets', `top ${ins.top}, right ${ins.right}, bottom ${ins.bottom}, left ${ins.left}`);
  add(
    'Layout',
    `${stage.layout.orientation}, page ${Math.round(stage.layout.page.w)} × ${Math.round(stage.layout.page.h)}, panel ${Math.round(stage.layout.panel.w)} × ${Math.round(stage.layout.panel.h)}, key ${Math.round(stage.layout.keyW)} × ${Math.round(stage.layout.keyH)}`,
  );
  add('Installed to Home Screen', isStandalone() ? 'yes' : 'no');
  add('Online', nav.onLine ? 'yes' : 'no');

  const ft = stage.frameTimes;
  if (ft.length > 10) {
    const sorted = [...ft].sort((a, b) => a - b);
    const avg = ft.reduce((a, b) => a + b, 0) / ft.length;
    add(
      'Frame time',
      `average ${avg.toFixed(1)} ms, worst ${(sorted[sorted.length - 1] ?? 0).toFixed(1)} ms, 95% under ${(sorted[Math.floor(sorted.length * 0.95)] ?? 0).toFixed(1)} ms`,
    );
  }

  add('Pen strokes seen', penStats.pens);
  add('Finger touches seen', penStats.touches);
  if (penStats.pens > 0) {
    const varies = penStats.pressureMax - penStats.pressureMin > 0.02;
    add(
      'Pen pressure',
      varies
        ? `varies (${penStats.pressureMin.toFixed(2)} to ${penStats.pressureMax.toFixed(2)})`
        : `does not vary (always ${penStats.pressureMax.toFixed(2)})`,
    );
    add('Pen tilt', penStats.tiltSeen ? 'reported' : 'not reported');
  } else
    add(
      'Pen pressure',
      'no pen stroke yet: draw a few lines with the Pencil, pressing soft and hard, then refresh this report',
    );
  add('Extra pen samples per event', penStats.maxSamplesPerEvent || 'none seen yet');
  add('Predicted points', penStats.predicted ? 'yes' : 'none seen yet');

  try {
    const voices = await listVoices();
    const pick = voices.filter((v) => /^(nl|en)/i.test(v.lang));
    add(
      'Voices (Dutch and English)',
      pick.length
        ? pick.map((v) => `${v.name} [${v.lang}${v.local ? '' : ', online'}]`).join('; ')
        : `none (of ${voices.length} voices)`,
    );
  } catch {
    add('Voices', 'could not be read');
  }
  // the music cannot be seen: whether it is on, how many notes went to the audio clock, whether that clock runs
  add(
    'Music',
    `${musicState.on ? `on, ${musicState.scheduled} notes handed out` : 'off'}, audio clock ${audioClock()}`,
  );

  try {
    const est = await nav.storage?.estimate?.();
    if (est)
      add(
        'Storage',
        `${((est.usage ?? 0) / 1048576).toFixed(1)} MB used of ${((est.quota ?? 0) / 1048576).toFixed(0)} MB`,
      );
    const persisted = await nav.storage?.persisted?.();
    add('Storage kept permanently', persisted === undefined ? 'unknown' : persisted ? 'yes' : 'not granted');
  } catch {
    add('Storage', 'could not be read');
  }

  let canShareFiles = false;
  try {
    const file = new File(['x'], 'test.json', { type: 'application/json' });
    canShareFiles = typeof nav.canShare === 'function' && nav.canShare({ files: [file] });
  } catch {
    canShareFiles = false;
  }
  add('Sharing files', canShareFiles ? 'yes' : 'no (falls back to a download)');

  try {
    const reg = await nav.serviceWorker?.getRegistration?.();
    add(
      'Offline copy',
      reg
        ? (reg.active ? 'installed' : 'installing') + (reg.waiting ? ', update waiting' : '')
        : 'not installed',
    );
  } catch {
    add('Offline copy', 'unknown');
  }
  add('Audio', 'AudioContext' in window || 'webkitAudioContext' in window ? 'available' : 'missing');
  add('IndexedDB', 'indexedDB' in window ? 'available' : 'missing');
  return lines.join('\n');
}
