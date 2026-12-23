import { firstScreen, INTRO } from './app/flow';
import * as game from './app/game';
import { loadGame } from './app/game';
import { played } from './platform/audio';
import { PlayScene } from './scenes/play';
import '@fontsource-variable/fredoka';
import '@fontsource/patrick-hand';
import './ui/styles.css';
import { render } from 'preact';
import { go, screen } from './app/nav';
import { runScreens, showing } from './app/screens';
import { boot, getStore, settings, updateSettings } from './app/services';
import { debugOn, layout, param } from './app/state';
import { watchForUpdate } from './app/update';
import { Stage } from './engine/stage';
import { initAudio } from './platform/audio';
import { APP_VERSION, watchPointers } from './platform/device';
import { blockBrowserGestures } from './platform/gestures';
import { readInsets } from './platform/insets';
import { needsInstall } from './platform/install';
import { initPwa } from './platform/pwa';
import { App } from './ui/App';

const canvas = document.getElementById('stage') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;

blockBrowserGestures();
initAudio();
watchPointers();

const stage = new Stage(canvas, { insets: readInsets });
stage.onLayout = (l) => {
  layout.value = l;
};
layout.value = stage.layout;
stage.start();

// Hooks for the debug panel, the bot and the end-to-end tests. Not present for a player.
const hooks = debugOn || navigator.webdriver;
if (hooks) {
  (window as unknown as { __cs: unknown }).__cs = {
    stage,
    version: APP_VERSION,
    go,
    screen,
    showing,
    ready: false,
  };
}

async function start(): Promise<void> {
  await boot(APP_VERSION);
  await loadGame();
  stage.setLeftHanded(settings.value.leftHanded);
  // Where to begin. In a Safari tab on an iPad the first thing shown is how to install the game.
  if (debugOn && param('screen') === 'demo') go({ name: 'demo' });
  else if (needsInstall() && !debugOn) go({ name: 'install' });
  else go(firstScreen());
  runScreens(stage);
  watchForUpdate();
  render(<App stage={stage} />, ui);
  if (hooks) {
    Object.assign((window as unknown as { __cs: object }).__cs, {
      ready: true,
      store: getStore(),
      game,
      played,
      settings,
      setAnswerMs: (ms: number | null) => {
        PlayScene.answerMs = ms;
      },
      /** For tests and the debug panel: a game that has its language and its first ten minutes behind it. */
      skipIntro: (lang: 'nl' | 'en' = 'nl') => {
        updateSettings({ lang: settings.peek().lang ?? lang, intro: INTRO.done });
        go({ name: 'cover' });
      },
    });
  }
}

void start();

// Canvas text needs the fonts loaded before it is drawn; redraw once they are.
void Promise.all([
  document.fonts.load("600 40px 'Fredoka Variable'"),
  document.fonts.load("24px 'Patrick Hand'"),
]).then(() => stage.draw());

void initPwa();
