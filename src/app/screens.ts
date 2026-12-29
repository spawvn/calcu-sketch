/** Turns the screen that is asked for into a scene on the page. The panel beside it is in src/ui/App.tsx. */
import { effect, signal, untracked } from '@preact/signals';
import { homeworkFixed } from '../core/backpages';
import { standIn } from '../draw/doodles';
import { type Drawing, isEmpty } from '../draw/model';
import type { Scene, Stage } from '../engine/stage';
import { type Key, t } from '../i18n';
import { sfx } from '../platform/audio';
import { taps } from '../platform/taps';
import { ClubScene } from '../scenes/club';
import { CoverScene } from '../scenes/cover';
import { CUTSCENES, CutScene, type CutsceneDef } from '../scenes/cutscene';
import { DemoScene } from '../scenes/demo';
import { GalleryScene } from '../scenes/gallery';
import { HomeworkScene } from '../scenes/homework';
import { LabScene } from '../scenes/lab';
import { MapScene } from '../scenes/map';
import { PlayScene } from '../scenes/play';
import { POND_PAGE } from '../scenes/pond';
import { SpeedScene } from '../scenes/speed';
import { StudioScene } from '../scenes/studio';
import { WorkshopScene } from '../scenes/workshop';
import {
  afterScene,
  benchMonster,
  clubMembers,
  isReleased,
  mapLine,
  PAGE_DRAWINGS,
  PAGE_STAMPS,
  tamedMonsters,
} from './flow';
import { resolvePage, story } from './game';
import { greetHomework, openHomework } from './homework';
import { type Screen, screen } from './nav';
import { allDrawings, ensureDrawing, getDrawing, saveDrawing, settings, updateSettings } from './services';
import { hush, say } from './talk';

export interface Showing {
  screen: Screen;
  scene: Scene;
}

/** What is on the page right now. Set after the scene has been put on the stage. */
export const showing = signal<Showing | null>(null);

/** The player's drawing for a prompt, or the ready-made one while there is none. */
function own(id: string, kind: Drawing['kind']): Drawing {
  const d = getDrawing(id);
  return d && !isEmpty(d) ? d : standIn(id, kind);
}

/** The crown the player drew, for the hero to wear from the day it was earned. */
const earnedCrown = (): Drawing | null =>
  story.peek().done.includes('c5boss') ? own('c5.crown', 'prop') : null;

/** A page with nothing drawn on it: what is shown comes from the menus over it. */
const blank = (): Scene => ({ draw() {} });

function makeScene(s: Screen): Scene {
  switch (s.name) {
    case 'cover':
      return new CoverScene(
        {
          hero: getDrawing('hero'),
          helper: getDrawing('helper'),
          name: getDrawing('name'),
          crown: earnedCrown(),
        },
        (which) =>
          which === 'title' ? t('app.name') : t(which === 'adventure' ? 'cover.adventure' : 'cover.pages'),
      );
    case 'studio':
      return new StudioScene(ensureDrawing(s.id, s.kind), saveDrawing, settings.peek().penHasPressure, (v) =>
        updateSettings({ penHasPressure: v }),
      );
    case 'demo':
      return new DemoScene();
    case 'gallery':
      return new GalleryScene(s.only, s.from, s.fill, s.seed, s.big);
    case 'play': {
      const helper = own('helper', 'helper');
      const page = resolvePage(s.page);
      const ask = PAGE_DRAWINGS[s.page];
      const stamp = PAGE_STAMPS[s.page];
      return new PlayScene(page, {
        // the Ink Tower always has a climber: the hero, or the ready-made one while none is drawn
        hero: s.page === 'tower' || getDrawing('hero') ? own('hero', 'hero') : null,
        helper,
        stamp: stamp ? own(stamp, 'prop') : ask ? own(ask.id, ask.kind) : helper,
        wake: (s.wake && getDrawing(s.wake)) || null,
        foe: (s.foe && getDrawing(s.foe)) || null,
        // there is no water in the mountains: there it is what hangs on the cable
        boat: own(page.chapter === 3 ? 'c3.cabin' : 'c2.boat', 'prop'),
        crown: earnedCrown(),
      });
    }
    case 'scene': {
      const def = CUTSCENES[s.id] ?? (CUTSCENES.arrive as CutsceneDef);
      return new CutScene(
        def,
        {
          hero: own('hero', 'hero'),
          helper: own('helper', 'helper'),
          all: def.ending ? allDrawings() : [],
          crown: def.ending ? own('c5.crown', 'prop') : null,
        },
        () => afterScene(s.id),
      );
    }
    case 'map': {
      const scene = new MapScene(
        story.peek(),
        own('hero', 'hero'),
        earnedCrown(),
        isReleased,
        (c) => t(`place.${c}` as Key),
        s.news,
        own(PAGE_DRAWINGS[POND_PAGE]?.id ?? 'c2.fish', 'prop'),
      );
      const line = mapLine(s.news, scene.canGo, story.peek().ended && story.peek().next === null);
      say(line.key, line.place ? { place: t(`place.${line.place}` as Key) } : undefined);
      return scene;
    }
    case 'club': {
      // open from day one: until something is brought to life, the hero and the first helper are the club
      const members = clubMembers();
      return new ClubScene(
        members.length ? members : [own('hero', 'hero'), own('helper', 'helper')],
        settings.peek().tricks,
      );
    }
    case 'workshop':
      return new WorkshopScene(benchMonster(), tamedMonsters(), s.tamed);
    case 'homework': {
      // the sheet in hand, or the next one; Stip says which sum it is
      const sheet = openHomework();
      greetHomework(sheet);
      return new HomeworkScene(Math.max(sheet.lines.length, homeworkFixed(sheet).length));
    }
    case 'speed': {
      const members = clubMembers();
      return new SpeedScene(members.length ? members : [own('hero', 'hero'), own('helper', 'helper')], s.ms);
    }
    case 'lab': {
      const helper = getDrawing('helper');
      return new LabScene(helper && !isEmpty(helper) ? helper : standIn('helper', 'helper'));
    }
    default:
      return blank();
  }
}

/** Which sheet of the sketchbook a screen is: going from one sheet to another turns the page. */
const sheetOf = (s: Screen): string =>
  s.name === 'play'
    ? `play:${s.page}:${s.wake ?? s.foe ?? ''}`
    : s.name === 'studio'
      ? `studio:${s.id}`
      : s.name;

export function runScreens(stage: Stage): void {
  let last: string | null = null;
  effect(() => {
    const s = screen.value;
    untracked(() => {
      // whoever was talking on the screen that is left stops, and a tap meant for it presses nothing here
      hush();
      taps.screenChanged();
      const scene = makeScene(s);
      const sheet = sheetOf(s);
      const turn = last !== null && sheet !== last;
      last = sheet;
      stage.setScene(scene, turn);
      if (turn) sfx('page');
      showing.value = { screen: s, scene };
    });
  });
}
