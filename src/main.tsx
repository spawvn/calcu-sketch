import { firstScreen, INTRO } from './app/flow';
import * as game from './app/game';
import { loadGame } from './app/game';
import { homework } from './app/homework';
import { played } from './platform/audio';
import { PlayScene } from './scenes/play';
import '@fontsource-variable/fredoka';
import '@fontsource/patrick-hand';
import './ui/styles.css';
import { effect } from '@preact/signals';
import { render } from 'preact';
import { followBackGesture } from './app/goback';
import { go, screen } from './app/nav';
import { runScreens, showing } from './app/screens';
import { boot, getStore, settings, trouble, updateSettings } from './app/services';
import { debugOn, layout, param } from './app/state';
import { hush } from './app/talk';
import { screenAfterUpdate, watchForUpdate } from './app/update';
import { musicLayers } from './core/music';
import { Stage } from './engine/stage';
import { onAndroid } from './i18n';
import { initAudio } from './platform/audio';
import { APP_VERSION, watchPointers } from './platform/device';
import { blockBrowserGestures } from './platform/gestures';
import { readInsets } from './platform/insets';
import { isAndroid, needsInstall } from './platform/install';
import { musicState, setMusic } from './platform/music';
import { initPwa, pretendNewVersion, pretendUpdate, updateReady } from './platform/pwa';
import { taps, watchTaps } from './platform/taps';
import { keepVoice, loadVoice, saidClips, voiceStored } from './platform/voice';
import { App } from './ui/App';

const canvas = document.getElementById('stage') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;

blockBrowserGestures();
// first of all listeners: the echo of a double tap is dropped before anything else hears it
watchTaps();
initAudio();
watchPointers();
// nobody goes on talking to a screen that is off
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hush();
});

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
  onAndroid(isAndroid());
  // Which lines Stip's recorded voice has, in both languages: known before the first line is said, or the
  // device's voice would say it. The lists come with the game; a slow one is not waited for.
  // A test that drives the game has the device's voice, which it can replace by one that keeps a diary, and
  // does not wait for sound nobody hears; `?voice` in the address gives a test the recorded voice.
  const ownVoice = !navigator.webdriver || param('voice') !== null;
  const voices = ownVoice ? Promise.all([loadVoice('nl'), loadVoice('en')]) : null;
  await boot(APP_VERSION);
  await Promise.race([voices, new Promise((r) => setTimeout(r, 1500))]);
  if (!trouble.value && !(await loadGame())) trouble.value = 'unreadable';
  if (trouble.value) {
    // the data cannot be used as it is: say so, and start nothing that could write over it
    render(<App stage={stage} />, ui);
    if (hooks)
      Object.assign((window as unknown as { __cs: object }).__cs, { ready: true, store: getStore() });
    return;
  }
  // the layout follows the setting, also when an import or a copy put back changes it under the page
  effect(() => stage.setLeftHanded(settings.value.leftHanded));
  // the sound of the recorded voice is fetched and kept where that voice does the talking
  effect(() => {
    const s = settings.value;
    if (ownVoice && s.lang && s.voice && s.voiceName === null) keepVoice(s.lang);
  });
  // the music, unless it is switched off: one more instrument for every colour the story has won back.
  // It belongs to the book: the page that says how to install the game is read without it.
  effect(() =>
    setMusic(settings.value.music && screen.value.name !== 'install', musicLayers(game.story.value.done)),
  );
  // Where to begin. In a browser tab on a tablet the first thing shown is how to install the game.
  const jump = debugOn ? param('page') : null;
  if (debugOn && param('screen') === 'demo') go({ name: 'demo' });
  else if (debugOn && param('screen') === 'gallery') {
    updateSettings({ lang: settings.peek().lang ?? 'nl' });
    go({
      name: 'gallery',
      only: param('skill'),
      from: Number(param('from') ?? 0),
      fill: Number(param('fill') ?? 1),
      seed: Number(param('seed') ?? 1),
      big: param('big') !== null,
    });
  } else if (jump) {
    // `?debug&page=c2p1`: straight into a page, for looking at it on a device. The first ten minutes are skipped.
    updateSettings({ lang: settings.peek().lang ?? 'nl', intro: INTRO.done });
    go({ name: 'play', page: jump });
  } else if (needsInstall(settings.peek().lang === null) && !debugOn) go({ name: 'install' });
  else {
    const first = firstScreen();
    // an update that was put in on the map comes back to the map
    const back = screenAfterUpdate();
    go(back === 'map' && first.name === 'cover' ? { name: 'map' } : first);
  }
  runScreens(stage);
  if (isAndroid()) followBackGesture();
  watchForUpdate();
  render(<App stage={stage} />, ui);
  if (hooks) {
    Object.assign((window as unknown as { __cs: object }).__cs, {
      ready: true,
      store: getStore(),
      game,
      homework,
      played,
      /** The clips of the recorded voice that were started, and how much of it is on the device. */
      saidClips,
      voiceStored,
      music: musicState,
      settings,
      /** For tests: a new version has "arrived"; putting it in is one reload, and it is counted. */
      fakeUpdate: () =>
        pretendUpdate(() => {
          sessionStorage.setItem('cs-updates', String(Number(sessionStorage.getItem('cs-updates') ?? 0) + 1));
          location.reload();
        }),
      /** For tests: the server has a new version, which the game finds the next time it asks. */
      fakeNewVersion: () =>
        pretendNewVersion(() => {
          sessionStorage.setItem('cs-updates', String(Number(sessionStorage.getItem('cs-updates') ?? 0) + 1));
          location.reload();
        }),
      updateWaiting: () => updateReady.value,
      setAnswerMs: (ms: number | null) => {
        PlayScene.answerMs = ms;
      },
      /** For tests: how long after a tap that changed the screen a second tap on the same spot is dropped. */
      setEchoMs: (ms: number) => {
        taps.echoMs = ms;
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
