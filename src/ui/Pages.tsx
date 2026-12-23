/** The player's own pages: a wall of pictures on the page, and Stip beside it. */
import { INTRO, PAGE_DRAWINGS } from '../app/flow';
import { go } from '../app/nav';
import { drawingsRev, freePages, getDrawing, newFreePage, removeDrawing, settings } from '../app/services';
import { layout } from '../app/state';
import { standIn } from '../draw/doodles';
import { type Drawing, type DrawingKind, isBlank, isEmpty, visibleMarks } from '../draw/model';
import { renderPicture } from '../draw/render';
import { type Key, t } from '../i18n';
import { canvasToFile, shareFile, stamp } from '../platform/share';
import { SkButton } from './Button';
import { Icon } from './Icons';
import { Bubble, Stip } from './Stip';

const thumbs = new Map<string, HTMLCanvasElement>();

function thumb(d: Drawing, w: number, h: number): HTMLCanvasElement {
  const key = `${d.id}|${d.rev}|${w}x${h}`;
  let c = thumbs.get(key);
  if (!c) {
    for (const k of thumbs.keys()) if (k.startsWith(`${d.id}|`)) thumbs.delete(k);
    c = renderPicture(visibleMarks(d), w * 2, h * 2, true);
    c.style.width = `${w}px`;
    c.style.height = `${h}px`;
    thumbs.set(key, c);
  }
  return c;
}

async function sharePicture(d: Drawing): Promise<void> {
  const canvas = renderPicture(visibleMarks(d), 1500, 1536, true);
  const file = await canvasToFile(canvas, `calcu-sketch-${stamp()}.png`);
  if (file) await shareFile(file);
}

/** What the adventure asks the player to draw, in the order it asks. */
const STORY: readonly { id: string; kind: DrawingKind; prompt: Key }[] = [
  { id: 'helper', kind: 'helper', prompt: 'studio.helper' },
  { id: 'hero', kind: 'hero', prompt: 'studio.hero' },
  { id: 'name', kind: 'name', prompt: 'studio.name' },
  ...Object.values(PAGE_DRAWINGS),
];
const FIRST = new Set(['helper', 'hero', 'name']);

/**
 * The drawings the adventure has asked for so far. Each was asked for once, on the way; from the wall any of
 * them can be drawn again, and the whole book follows. One that was left blank shows what the game drew.
 */
function storyDrawings(): { id: string; kind: DrawingKind; prompt: Key; shown: Drawing }[] {
  const introDone = settings.value.intro >= INTRO.cover;
  return STORY.filter((s) => (FIRST.has(s.id) ? introDone : getDrawing(s.id) !== undefined)).map((s) => {
    const d = getDrawing(s.id);
    return { ...s, shown: d && !isEmpty(d) ? d : standIn(s.id, s.kind) };
  });
}

export function Pages() {
  const l = layout.value;
  const p = l.panel;
  void drawingsRev.value;
  const pages = freePages().filter((d) => !isBlank(d));
  const story = storyDrawings();
  const cols = l.page.w > 620 ? 3 : 2;
  const gap = 14;
  const padX = 26 * l.scale + 10;
  const tileW = Math.floor((l.page.w - padX * 2 - gap * (cols - 1)) / cols);
  const tileH = Math.round(tileW * 0.92);
  const open = (d: Drawing) =>
    go({ name: 'studio', id: d.id, kind: 'free', prompt: 'studio.free', back: { name: 'pages' } });
  const land = l.orientation === 'landscape';
  const line: Key = pages.length > 0 ? 'pages.hello' : story.length > 0 ? 'pages.empty.story' : 'pages.empty';
  return (
    <>
      <div
        class="abs hit scroll pages"
        data-testid="pages"
        style={{
          left: `${l.page.x}px`,
          top: `${l.page.y}px`,
          width: `${l.page.w}px`,
          height: `${l.page.h}px`,
          padding: `${18 * l.scale + 8}px ${padX}px`,
          gap: `${gap}px`,
          gridTemplateColumns: `repeat(${cols}, ${tileW}px)`,
        }}
      >
        <button
          type="button"
          class="tile new"
          style={{ width: `${tileW}px`, height: `${tileH}px` }}
          aria-label={t('pages.new')}
          data-testid="page-new"
          onClick={() => open(newFreePage())}
        >
          <Icon name="plus" size={Math.min(84, tileW * 0.4)} />
        </button>
        {pages.map((d, i) => (
          <div
            key={d.id}
            class="tile"
            style={{
              width: `${tileW}px`,
              height: `${tileH}px`,
              transform: `rotate(${((i * 37) % 5) - 2}deg)`,
            }}
          >
            <button
              type="button"
              class="tile-open"
              aria-label={t('pages.open', { n: i + 1 })}
              data-testid={`page-${i}`}
              onClick={() => open(d)}
              ref={(el) => {
                if (el) el.replaceChildren(thumb(d, tileW - 12, tileH - 12));
              }}
            />
            {d.alive && (
              <span class="tile-alive" data-testid={`page-alive-${i}`} title={t('pages.alive')}>
                <Icon name="life" size={30} />
              </span>
            )}
            <div class="tile-tools">
              {!d.alive && (
                <SkButton
                  w={52}
                  h={52}
                  seed={400 + i}
                  r={10}
                  fill="#fff3b0"
                  label={t('pages.wake')}
                  testid={`page-wake-${i}`}
                  onLift
                  onPress={() => go({ name: 'play', page: 'mini', wake: d.id })}
                >
                  <Icon name="life" size={28} />
                </SkButton>
              )}
              <SkButton
                w={52}
                h={52}
                seed={200 + i}
                r={10}
                label={t('pages.share')}
                testid={`page-share-${i}`}
                onLift
                onPress={() => void sharePicture(d)}
              >
                <Icon name="share" size={28} />
              </SkButton>
              <SkButton
                w={52}
                h={52}
                seed={300 + i}
                r={10}
                label={t('pages.delete')}
                testid={`page-delete-${i}`}
                hold={900}
                fill="#ffe0d4"
                onPress={() => removeDrawing(d.id)}
              >
                <Icon name="clear" size={28} />
              </SkButton>
            </div>
          </div>
        ))}
        {story.length > 0 && <div class="pages-head">{t('pages.story')}</div>}
        {story.map((d, i) => (
          <div
            key={d.id}
            class="tile"
            style={{
              width: `${tileW}px`,
              height: `${tileH}px`,
              transform: `rotate(${((i * 23) % 5) - 2}deg)`,
            }}
          >
            <button
              type="button"
              class="tile-open"
              aria-label={t('pages.story.open', { what: t(d.prompt) })}
              data-testid={`story-${d.id}`}
              onClick={() =>
                go({ name: 'studio', id: d.id, kind: d.kind, prompt: d.prompt, back: { name: 'pages' } })
              }
              ref={(el) => {
                if (el) el.replaceChildren(thumb(d.shown, tileW - 12, tileH - 12));
              }}
            />
          </div>
        ))}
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
          h={land ? 140 : 120}
          text={t(line)}
          testid="pages-line"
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
