import '@fontsource-variable/fredoka';
import '@fontsource/patrick-hand';
import './ui/styles.css';
import { render } from 'preact';
import { debugOn, layout } from './app/state';
import { Stage } from './engine/stage';
import { APP_VERSION, watchPointers } from './platform/device';
import { blockBrowserGestures } from './platform/gestures';
import { readInsets } from './platform/insets';
import { initPwa } from './platform/pwa';
import { DemoScene } from './scenes/demo';
import { App } from './ui/App';

const canvas = document.getElementById('stage') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;

blockBrowserGestures();
watchPointers();

const stage = new Stage(canvas, { insets: readInsets });
stage.onLayout = (l) => {
  layout.value = l;
};
layout.value = stage.layout;

const scene = new DemoScene();
stage.setScene(scene);
stage.start();
render(<App stage={stage} scene={scene} />, ui);

// Canvas text needs the fonts loaded before it is drawn; redraw once they are.
void Promise.all([
  document.fonts.load("600 40px 'Fredoka Variable'"),
  document.fonts.load("24px 'Patrick Hand'"),
]).then(() => stage.draw());

void initPwa();

// Hooks for the debug panel, the bot and the end-to-end tests. Not present for a player.
if (debugOn || navigator.webdriver) {
  (window as unknown as { __cs: unknown }).__cs = { stage, scene, version: APP_VERSION };
}
