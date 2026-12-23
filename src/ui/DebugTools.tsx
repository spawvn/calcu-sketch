/** Extra buttons in the debug panel: jump straight to any screen. English only, like the rest of the panel. */
import { go } from '../app/nav';

export function DebugTools() {
  return (
    <div class="row" style={{ marginTop: '8px' }}>
      <button type="button" data-testid="debug-cover" onClick={() => go({ name: 'cover' })}>
        Cover
      </button>
      <button type="button" data-testid="debug-parent" onClick={() => go({ name: 'parent' })}>
        Parent page
      </button>
      <button type="button" data-testid="debug-demo" onClick={() => go({ name: 'demo' })}>
        Shell demo
      </button>
      <button type="button" data-testid="debug-speed" onClick={() => go({ name: 'speed' })}>
        Speed test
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
  );
}
