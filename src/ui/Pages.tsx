/** The player's own drawings: a wall of pictures on the page, and Stip beside it. */
import { type Ask, askedDrawings } from '../app/flow';
import { go } from '../app/nav';
import { drawingsRev, freePages, getDrawing, newFreePage, removeDrawing } from '../app/services';
import { layout } from '../app/state';
import { standIn } from '../draw/doodles';
import { type Drawing, isBlank, isEmpty, visibleMarks } from '../draw/model';
import { renderPicture } from '../draw/render';
import { pictureOf } from '../draw/shown';
import { type Key, t } from '../i18n';
import { canvasToFile, shareFile, stamp } from '../platform/share';
import { BackButton, HEAD_H, PageHead } from './BackButton';
import { SkButton } from './Button';
import { Icon } from './Icons';
import { useReadOut } from './read-out';
import { Bubble, Stip } from './Stip';

const thumbs = new Map<string, HTMLCanvasElement>();

/** The height of the line under a drawing of the adventure that says what it is. */
const TITLE_H = 32;

function thumb(d: Drawing, w: number, h: number): HTMLCanvasElement {
  // the number of marks too: a backup put back can hold another drawing under the same name and count
  const key = `${d.id}|${d.rev}|${d.marks.length}|${w}x${h}`;
  let c = thumbs.get(key);
  if (!c) {
    for (const k of thumbs.keys()) if (k.startsWith(`${d.id}|`)) thumbs.delete(k);
    // as it is shown on its own: a cow's spot on its cow
    c = pictureOf(d, w * 2, h * 2);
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

/**
 * The drawings the adventure has asked for so far. Each was asked for once, on the way; from the wall any of
 * them can be drawn again, and the whole book follows. One that was left blank shows what the game drew.
 */
function storyDrawings(): (Ask & { shown: Drawing })[] {
  return askedDrawings().map((s) => {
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
  useReadOut(t(line));
  return (
    <>
      <div
        class="abs hit scroll pages"
        data-testid="pages"
        style={{
          left: `${l.page.x}px`,
          top: `${l.page.y + HEAD_H}px`,
          width: `${l.page.w}px`,
          height: `${l.page.h - HEAD_H}px`,
          padding: `${12 * l.scale + 8}px ${padX}px ${18 * l.scale + 8}px`,
          borderRadius: '0 0 12px 12px',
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
              aria-label={t('pages.story.open', { what: t(d.title) })}
              data-testid={`story-${d.id}`}
              onClick={() =>
                go({ name: 'studio', id: d.id, kind: d.kind, prompt: d.prompt, back: { name: 'pages' } })
              }
              ref={(el) => {
                if (el) el.replaceChildren(thumb(d.shown, tileW - 12, tileH - 12 - TITLE_H));
              }}
            />
            {/* what it is meant to be: a drawing that did not come out clear can be found and made again */}
            <span class="tile-title" data-testid={`title-${d.id}`} style={{ height: `${TITLE_H}px` }}>
              {t(d.title)}
            </span>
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
      </div>
      <PageHead title={t('pages.title')} />
      <BackButton onPress={() => go({ name: 'cover' })} />
    </>
  );
}
