import Phaser from 'phaser';
import './style.css';
import { BACKGROUND_COLOR } from './assets/manifest';
import { installDebugApi, topSceneKey } from './debug/api';
import { readUrlFlags } from './debug/flags';
import { GameScene } from './scenes/GameScene';
import { TitleScene } from './scenes/TitleScene';

const flags = readUrlFlags(window.location.search);
// Randomness is picked here, in the adapter; the game rules only ever receive the seed. Each run
// without `?seed` picks its own seed in GameScene; this one is what the debug snapshot shows before.
const pageSeed = flags.seed ?? crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;

const gameScene = new GameScene({
  debug: flags.debug,
  seed: flags.seed,
  invulnerable: flags.invulnerable,
});

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: BACKGROUND_COLOR,
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  // Two touch pointers, so the pause button can be tapped while a thumb holds the joystick.
  input: { activePointers: 2 },
  scene: [new TitleScene(), gameScene],
});

if (flags.debug) {
  installDebugApi(
    () => topSceneKey(game),
    () => gameScene.session,
    pageSeed,
  );
}
