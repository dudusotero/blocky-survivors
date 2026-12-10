import Phaser from 'phaser';
import './style.css';
import { BACKGROUND_COLOR } from './assets/manifest';
import { createSoundPlayer } from './audio/player';
import { createSound } from './audio/sound';
import { EMPTY_DRAWN, installDebugApi, topSceneKey } from './debug/api';
import { readUrlFlags } from './debug/flags';
import { LIGHT_CAP } from './render/effects/budget';
import { createEffects } from './render/effects/service';
import { browserStorage } from './save/bestTimes';
import { createEffectsSettingsStore } from './save/effectsSettings';
import { createSoundSettingsStore } from './save/soundSettings';
import { GameScene } from './scenes/GameScene';
import { OptionsScene } from './scenes/OptionsScene';
import { TitleScene } from './scenes/TitleScene';

const flags = readUrlFlags(window.location.search);
// Randomness is picked here, in the adapter; the game rules only ever receive the seed. Each run
// without `?seed` picks its own seed in GameScene; this one is what the debug snapshot shows before.
const pageSeed = flags.seed ?? crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;

// The page's only audio: created inside the first user gesture (browsers refuse audio before one)
// and resumed on every later gesture, which also covers iOS suspending it after an app switch.
const player = createSoundPlayer();
const sound = createSound(player, createSoundSettingsStore(browserStorage()));
const unlockAudio = (): void => player.unlock();
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) {
  window.addEventListener(type, unlockAudio, { capture: true, passive: true });
}
// M mutes and unmutes on every screen.
window.addEventListener('keydown', (event) => {
  if (event.code !== 'KeyM' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }
  sound.toggleMute();
});

// The page's effects: the Reduce effects setting (saved in its own entry) and the counts the debug
// API reports.
const effects = createEffects(createEffectsSettingsStore(browserStorage()));

const gameScene = new GameScene(
  {
    debug: flags.debug,
    seed: flags.seed,
    invulnerable: flags.invulnerable,
    build: flags.build,
    firstBossDue: flags.firstBossDue,
  },
  sound,
  effects,
);

const titleScene = new TitleScene();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: BACKGROUND_COLOR,
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  // Two touch pointers, so the pause button can be tapped while a thumb holds the joystick.
  input: { activePointers: 2 },
  // Sounds are synthesized by src/audio, which owns the page's only audio context.
  audio: { noAudio: true },
  // The light pool's size is compiled into the lighting shader (specs/017-power-glow R1).
  render: { maxLights: LIGHT_CAP },
  // Options is last, so it is drawn over the select or the paused run it opens from.
  scene: [titleScene, gameScene, new OptionsScene(sound, effects)],
});

// A hidden page is silent: whatever still plays stops at once.
game.events.on(Phaser.Core.Events.HIDDEN, () => sound.stopAll());

if (flags.debug) {
  installDebugApi(
    () => topSceneKey(game),
    () => gameScene.session,
    pageSeed,
    sound,
    () => titleScene.selectSnapshot(),
    () => {
      const top = topSceneKey(game);
      if (top === GameScene.KEY) return gameScene.drawnFrame();
      if (top === TitleScene.KEY) return titleScene.drawnFrame();
      return EMPTY_DRAWN;
    },
    effects,
  );
}
