/** Beside the picture gallery: which pictures are showing, and the buttons to leaf through them. */
import { layout } from '../app/state';
import type { GalleryScene } from '../scenes/gallery';

export function Gallery({ scene }: { scene: GalleryScene }) {
  const p = layout.value.panel;
  const from = scene.from.value;
  const fill = scene.fill.value;
  const shown = scene.list.slice(from, from + scene.per);
  return (
    <div
      class="abs"
      data-testid="gallery"
      style={{
        left: `${p.x}px`,
        top: `${p.y}px`,
        width: `${p.w}px`,
        height: `${p.h}px`,
        color: '#fffdf6',
        fontSize: '17px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
      }}
    >
      <div>
        {from + 1}–{from + shown.length} / {scene.list.length} · fill {fill} · seed {scene.seed.value}
      </div>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <button
          type="button"
          style={{ color: '#221d2b', padding: '6px 12px' }}
          data-testid="gallery-prev"
          onClick={() => scene.page(-1)}
        >
          prev
        </button>
        <button
          type="button"
          style={{ color: '#221d2b', padding: '6px 12px' }}
          data-testid="gallery-next"
          onClick={() => scene.page(1)}
        >
          next
        </button>
        <button
          type="button"
          style={{ color: '#221d2b', padding: '6px 12px' }}
          data-testid="gallery-fill"
          onClick={() => scene.cycleFill()}
        >
          fill
        </button>
        <button
          type="button"
          style={{ color: '#221d2b', padding: '6px 12px' }}
          data-testid="gallery-seed"
          onClick={() => scene.nextSeed()}
        >
          seed
        </button>
      </div>
      {shown.map((s) => (
        <div key={`${s.skill}:${s.level}`}>
          {s.skill} {s.level} {s.support}
        </div>
      ))}
    </div>
  );
}
