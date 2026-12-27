/** What a boss says himself: a bubble on the page, hanging under him, while the one beside Stip is gone. */
import { layout } from '../app/state';
import { caption } from '../app/talk';
import { PAGE_W } from '../core/layout';
import { Bubble } from './Stip';

/** True while the line that is showing is a boss's and not Stip's. */
export const bossSpeaks = (): boolean => !!caption.value && caption.value.who !== 'stip';

export function BossBubble() {
  const line = caption.value;
  if (!line || line.who === 'stip' || !line.at) return null;
  const l = layout.value;
  const w = Math.min(l.page.w * 0.72, 430);
  const h = Math.min(l.page.h * 0.24, 170);
  // under him, and wholly on the page
  const half = w / 2 + 10;
  const mid = Math.max(half, Math.min(PAGE_W * l.scale - half, line.at.x * l.scale));
  return (
    <div
      class="abs boss-says"
      data-testid="boss-says"
      data-who={line.who}
      style={{
        left: `${l.page.x + mid - w / 2}px`,
        top: `${l.page.y + (line.at.y + 26) * l.scale}px`,
      }}
    >
      <Bubble w={w} h={h} text={line.text} seed={78} tail="up" testid="caption" />
    </div>
  );
}
