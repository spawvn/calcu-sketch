/** Turns the screen that is asked for into a scene on the page. The panel beside it is in src/ui/App.tsx. */
import { effect, signal, untracked } from '@preact/signals';
import { standIn } from '../draw/doodles';
import { type Drawing, isEmpty } from '../draw/model';
import type { Scene, Stage } from '../engine/stage';
import { t } from '../i18n';
import { CoverScene } from '../scenes/cover';
import { DemoScene } from '../scenes/demo';
import { LabScene } from '../scenes/lab';
import { PlayScene } from '../scenes/play';
import { StudioScene } from '../scenes/studio';
import { type Screen, screen } from './nav';
import { ensureDrawing, getDrawing, saveDrawing, settings, updateSettings } from './services';

export interface Showing {
  screen: Screen;
  scene: Scene;
}

/** What is on the page right now. Set after the scene has been put on the stage. */
export const showing = signal<Showing | null>(null);

/** A page with nothing drawn on it: what is shown comes from the menus over it. */
const blank = (): Scene => ({ draw() {} });

function makeScene(s: Screen): Scene {
  switch (s.name) {
    case 'cover':
      return new CoverScene(
        { hero: getDrawing('hero'), helper: getDrawing('helper'), name: getDrawing('name') },
        (which) =>
          which === 'title' ? t('app.name') : t(which === 'adventure' ? 'cover.adventure' : 'cover.pages'),
      );
    case 'studio':
      return new StudioScene(ensureDrawing(s.id, s.kind), saveDrawing, settings.peek().penHasPressure, (v) =>
        updateSettings({ penHasPressure: v }),
      );
    case 'demo':
      return new DemoScene();
    case 'play': {
      const own = (id: string, kind: Drawing['kind']): Drawing => {
        const d = getDrawing(id);
        return d && !isEmpty(d) ? d : standIn(id, kind);
      };
      const helper = own('helper', 'helper');
      return new PlayScene(s.page, { hero: own('hero', 'hero'), helper, stamp: helper });
    }
    case 'lab': {
      const helper = getDrawing('helper');
      return new LabScene(helper && !isEmpty(helper) ? helper : standIn('helper', 'helper'));
    }
    default:
      return blank();
  }
}

export function runScreens(stage: Stage): void {
  effect(() => {
    const s = screen.value;
    untracked(() => {
      const scene = makeScene(s);
      stage.setScene(scene);
      showing.value = { screen: s, scene };
    });
  });
}
