import Phaser from 'phaser';
import './style.css';
import { BACKGROUND_COLOR } from './assets/manifest';
import { installDebugApi, topSceneKey } from './debug/api';
import { readUrlFlags } from './debug/flags';
import { TitleScene } from './scenes/TitleScene';

const flags = readUrlFlags(window.location.search);
// Randomness is picked here, in the adapter; the game rules only ever receive the seed.
const seed = flags.seed ?? crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: BACKGROUND_COLOR,
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  scene: [TitleScene],
});

if (flags.debug) {
  installDebugApi(() => topSceneKey(game), seed);
}
