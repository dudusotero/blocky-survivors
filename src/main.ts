import Phaser from 'phaser';
import './style.css';
import { BACKGROUND_COLOR } from './assets/manifest';
import { createSoundPlayer } from './audio/player';
import { createSound } from './audio/sound';
import { createThemeLoader } from './audio/theme';
import { EMPTY_DRAWN, installDebugApi, roomSnapshot, topSceneKey } from './debug/api';
import { readUrlFlags } from './debug/flags';
import { isTextEntryTarget } from './input/textEntry';
import { createCoop } from './net/coop';
import { savedSeat, withSeat } from './net/heldSeat';
import { relayAddress } from './net/relayAddress';
import { connect } from './net/socket';
import { GAME_VERSION } from './net/version';
import { LIGHT_CAP } from './render/effects/budget';
import { createEffects } from './render/effects/service';
import { browserStorage } from './save/bestTimes';
import { createEffectsSettingsStore } from './save/effectsSettings';
import { createSoundSettingsStore } from './save/soundSettings';
import { GameScene } from './scenes/GameScene';
import { createOpeningStatus, OpeningScene } from './scenes/OpeningScene';
import { OptionsScene } from './scenes/OptionsScene';
import { RoomScene } from './scenes/RoomScene';
import { TitleScene } from './scenes/TitleScene';
import { firstScreen } from './ui/firstScreen';

const flags = readUrlFlags(window.location.search);
// Randomness is picked here, in the adapter; the game rules only ever receive the seed. Each run
// without `?seed` picks its own seed in GameScene; this one is what the debug snapshot shows before.
const pageSeed = flags.seed ?? crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;

// The page's only audio: created inside the first user gesture (browsers refuse audio before one)
// and resumed on every later gesture, which also covers iOS suspending it after an app switch. The
// title screen's first opening starts only once it runs (specs/032-opening-sound FR-002, FR-003).
const player = createSoundPlayer();
// The opening theme (specs/025-title-opening research.md R8): fetched once the title screen is
// shown, decoded with the page's context as soon as one exists; any failure leaves the opening silent.
const theme = createThemeLoader(
  (url) =>
    fetch(url).then((response) =>
      response.ok ? response.arrayBuffer() : Promise.reject(new Error(String(response.status))),
    ),
  (bytes) => player.decode(bytes),
);
const sound = createSound(player, createSoundSettingsStore(browserStorage()), theme);
// These listeners are the only place that asks the browser for sound. Chrome lets a page resume its
// context at any moment after one input, so asking anywhere else, as when the 15 s of the title screen
// end or the page is shown again, would bring back sound the browser had stopped; and Safari accepts
// the request only inside an input. They capture on `window`, so they run before Phaser hands the same
// event to the scene (specs/032-opening-sound research.md R3).
const unlockAudio = (): void => {
  player.unlock();
  theme.prepare();
};
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) {
  window.addEventListener(type, unlockAudio, { capture: true, passive: true });
}
// The status of the opening and its title screen (specs/028-opening-first data-model.md), shared by
// their scene, the M key and the debug API.
const openingStatus = createOpeningStatus();
// M mutes and unmutes on every screen, except while typing in a text field (the room code) and
// while the opening plays or the title screen shows, up to the frame in which the select takes over:
// there M only does what any other key does (specs/032-opening-sound research.md R6).
// This listener runs before Phaser's, so before M acts.
window.addEventListener('keydown', (event) => {
  if (event.code !== 'KeyM' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }
  if (event.target instanceof HTMLElement && isTextEntryTarget(event.target)) return;
  if (openingStatus.playing || openingStatus.titleScreen !== null) return;
  sound.toggleMute();
});

// The page's effects: the Reduce effects setting (saved in its own entry) and the counts the debug
// API reports.
const effects = createEffects(createEffectsSettingsStore(browserStorage()));

// Online co-op (specs/021-online-coop research.md R11, R12): only when a relay address is known
// (the build setting, else the local relay on a page served from localhost or 127.0.0.1).
const relay = relayAddress(import.meta.env.VITE_RELAY_URL, window.location.hostname);
const coop =
  relay === null
    ? null
    : createCoop(
        relay,
        GAME_VERSION,
        () => performance.now(),
        connect,
        window.location.origin + window.location.pathname,
        window.location.host,
      );

const gameOptions = {
  debug: flags.debug,
  seed: flags.seed,
  invulnerable: flags.invulnerable,
  build: flags.build,
  firstBoss: flags.firstBoss,
  down: flags.down,
};
const gameScene = new GameScene(gameOptions, sound, effects, coop);
// A room link (`?room=<code>`) opens the friend menu joining that room once the select has loaded.
const titleScene = new TitleScene(coop, flags.room);
// The opening and the title screen, which start the select (specs/028-opening-first).
const openingScene = new OpeningScene(sound, effects, openingStatus);
// A page that reloads during a room's run asks for its own seat: read here, before `syncAddress`
// first writes the history entry (specs/031-coop-wait-reconnect research.md R8).
const reloadSeat =
  flags.room === undefined ? undefined : savedSeat(window.history.state, flags.room);
const roomScene = new RoomScene(coop, gameOptions, reloadSeat);
// Phaser starts the first scene of its list: the title screen's or the select (specs/028-opening-first R3).
const opensOn = firstScreen({
  debug: flags.debug,
  opening: flags.opening,
  joinsRoom: coop !== null && flags.room !== undefined,
});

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
  scene: [
    ...(opensOn === 'opening' ? [openingScene, titleScene] : [titleScene, openingScene]),
    gameScene,
    roomScene,
    new OptionsScene(sound, effects),
  ],
});

// A hidden page is silent: whatever still plays stops at once.
game.events.on(Phaser.Core.Events.HIDDEN, () => sound.stopAll());
// A room's run that starts while this page is hidden holds the shared pause at once (FR-005).
game.events.on(Phaser.Core.Events.HIDDEN, () => coop?.setPageHidden(true));
game.events.on(Phaser.Core.Events.VISIBLE, () => coop?.setPageHidden(false));
// The page's keep-alive to the relay, also while paused, waiting or hidden (a timer keeps running,
// throttled, in a hidden tab; specs/022-coop-revive-four research.md R6, R10).
// While in a room the page address carries `room=<code>` beside its other parameters, so a reload
// takes the seat back with `?debug=1` and the rest kept; leaving the room removes it (R10). During a
// run the tab's history entry also keeps the seat, so the reload asks for that one
// (specs/031-coop-wait-reconnect research.md R8). Both are written only when one of them changes.
let keptSeat: string | undefined;
const syncAddress = (code: string | null, seat: number | null): void => {
  const params = new URLSearchParams(window.location.search);
  const kept = JSON.stringify([code, seat]);
  if (params.get('room') === code && keptSeat === kept) return;
  keptSeat = kept;
  if (code === null) params.delete('room');
  else params.set('room', code);
  const query = params.toString();
  const address = `${window.location.pathname}${query === '' ? '' : `?${query}`}${window.location.hash}`;
  window.history.replaceState(withSeat(window.history.state, code, seat), '', address);
};
// The room and the seat of the address stay until the join they ask for has its answer, up to 8 s after
// a reload (`SAVED_SEAT_MS` in src/net/coop.ts), so another reload meanwhile asks for the same seat.
let asked = flags.room === undefined;
if (coop !== null) {
  setInterval(() => {
    coop.tick();
    const { code, runSeat, busy, notice } = coop.view();
    asked ||= busy || code !== null || notice !== null;
    if (asked && !busy) syncAddress(code, runSeat);
  }, 250);
}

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
      if (top === OpeningScene.KEY) return openingScene.drawnFrame();
      return EMPTY_DRAWN;
    },
    effects,
    {
      room: () =>
        coop === null
          ? null
          : roomSnapshot(coop.view(), coop.sessionView(), coop.roster(), gameScene.holdView()),
      screen: () => roomScene.roomScreen(),
      chat: () => roomScene.chatView(),
      drop: () => coop?.dropConnection(),
    },
    () => openingStatus,
    () => openingStatus.titleScreen,
  );
}
