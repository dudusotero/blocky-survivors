# Quickstart: verify the opening with sound

## Setup

```powershell
pnpm install
pnpm lint; pnpm typecheck; pnpm test; pnpm build
pnpm preview   # http://localhost:4173, in its own terminal
pnpm relay     # in its own terminal, only for the check `room`; port 8787 must be free
```

Vite runs one preview per project folder. For another address set the environment variable `BASE`, for example `http://localhost:4198`.

## Run the checks

The script at the end of this file does the checks of SC-001 to SC-006, each once, and takes about 8 minutes. Copy it to a file outside the repository (it is not part of the test suite) and run it from the repository root:

```powershell
node -e "const f=require('fs'),p=require('path');const t=f.readFileSync('specs/032-opening-sound/quickstart.md','utf8').split('<!-- script -->')[2].split('\n').slice(3,-3).join('\n');f.writeFileSync(p.join(require('os').tmpdir(),'opening-sound.mjs'),t)"
node "$env:TEMP/opening-sound.mjs"               # every check
node "$env:TEMP/opening-sound.mjs" sc002 sc005   # only these
```

It prints PASS or FAIL per check, with the measured levels or times in brackets, and the folder of its screenshots when something failed (`%TEMP%/opening-sound`, or `SHOTS`).

| Check | Covers | About |
|---|---|---|
| `sc001` | SC-001: 60 s without input, mouse movement, the links, `?debug=1` alone | 95 s |
| `room` | SC-001: a room link with `&opening=1` | 25 s |
| `sc002` | SC-002: Enter, Enter, Enter; M never mutes; a held key takes one step | 20 s |
| `sc003` | SC-003: touch; a cancelled touch starts nothing | 12 s |
| `mouse` | FR-002, FR-004: a click starts on release and skips on the press | 5 s |
| `sc004`, `sc004stopped` | SC-004: the end, the replay, sound stopped by the browser | 135 s |
| `hidden` | SC-004: a hidden page | 22 s |
| `sc005` | SC-005: Esc, then Enter | 6 s |
| `sc006` | SC-006: muted, slow, missing and failed music, no audio support, storage | 35 s |
| `screens` | FR-007: both prompts at 1280×720, 390×844 and 844×390 | 100 s |

Then look at the seven screenshots: the prompt is whole, in the same place with each text, and nothing overlaps.

Finish with the project's smoke check: a run started from the select after a skipped opening plays as before, at 1280×720 with the keyboard and at 390×844 with touch.

## How it measures

A script added before the page's own code routes everything that goes to `AudioContext.destination` through an analyser. Every 100 ms the page writes the level (dBFS RMS of the last 4096 samples, null for silence or no running context) and the snapshot to the console, and the test reads them there. Until the first input of a page load the script runs nothing in the page: Chrome counts `page.evaluate()` and a screenshot as an input, and Esc would then pass as one that allows sound. Keep it so when you add a check. `page.evaluate()` is used only after an input, to suspend the context and to read the storage.

On main before this feature the same meter gave silence during the first opening, −43.8 to −33.7 dBFS in every sample from 0.2 to 1 s of a replay, and silence 1 s after a skip.

Expected in the console: Chrome's warning that the audio context was not allowed to start (`sc005`), its error for the failed download (`sc006`) and its error about cancelling a `touchcancel`, which comes from Phaser (`sc003`). The script fails on any other error.

## Slice 1

Slice 1 changes nothing a player sees. Check `pnpm test`, and on the preview that the page still opens on the opening, that a key leads to the title screen with `snapshot().titleScreen.promptText` "Tap or press a key to play", and that `snapshot().sound.running` is then true.

## Not verifiable here

Sound in Safari (iPhone, iPad, Mac), Chrome on a real Android phone, Firefox, an iPhone's silent mode and a phone that was locked. The owner can try them on the pull request's preview; they gate nothing.

## The script

<!-- script -->

```js
// Web QA for spec 032. Run from the repository root: node <path>/opening-sound.mjs [check ...]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const { chromium, webkit } = createRequire(join(process.cwd(), 'package.json'))('@playwright/test');
const ORIGIN = process.env.BASE ?? 'http://localhost:4173';
const URL1 = `${ORIGIN}/?debug=1&opening=1`;
const SHOTS = process.env.SHOTS ?? join(tmpdir(), 'opening-sound');
mkdirSync(SHOTS, { recursive: true });
const START = 'Tap or press a key to start';
const LOADING = 'Loading the music…';
const PLAY = 'Tap or press a key to play';
const DESKTOP = { viewport: { width: 1280, height: 720 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Runs in the page before its own code: an analyser in front of the speakers, and every 100 ms the
// level (dBFS RMS; null for silence or no context) and the snapshot, written to the console.
function meter() {
  let analyser = null;
  if (window.AudioNode) {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (target, ...rest) {
      if (target !== this.context.destination) return connect.call(this, target, ...rest);
      window.__context = this.context;
      analyser ??= this.context.createAnalyser();
      analyser.fftSize = 4096;
      connect.call(analyser, target);
      return connect.call(this, analyser);
    };
  }
  const read = () => {
    if (analyser === null) return null;
    const data = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(data);
    // A suspended context keeps its last block: nothing reaches the speakers.
    if (window.__context.state !== 'running') return null;
    const rms = Math.sqrt(data.reduce((sum, v) => sum + v * v, 0) / data.length);
    return rms === 0 ? null : Math.round(200 * Math.log10(rms)) / 10;
  };
  setInterval(() => {
    const s = window.__blocky?.snapshot();
    if (!s) return;
    const { scene, opening, titleScreen, select, run, roomScreen, sound } = s;
    console.log('@' + JSON.stringify({
      t: performance.now(), db: read(), hidden: document.hidden, scene, opening, titleScreen,
      prompt: titleScreen?.promptText ?? null, select, run: run && run.players[0].hero,
      roomScreen, running: sound.running, muted: sound.muted,
    }));
  }, 100);
}

const browsers = {};
let failures = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail === '' ? '' : `  [${detail}]`}`);
};

/** Opens `url` in a fresh context; `samples` fills from the console, so nothing runs in the page. */
async function open(url = URL1, options = DESKTOP, { type = 'chromium', before, allowed = [] } = {}) {
  browsers[type] ??= await { chromium, webkit }[type].launch();
  const context = await browsers[type].newContext(options);
  await context.route('https://github.com/**', (route) => route.fulfill({ body: 'ok' }));
  const page = await context.newPage();
  const samples = [];
  page.on('console', (m) => {
    if (m.text().startsWith('@')) samples.push(JSON.parse(m.text().slice(1)));
    else if (m.type() === 'error' && !allowed.some((a) => m.text().includes(a))) {
      check('no console error', false, m.text());
    }
  });
  page.on('pageerror', (e) => check('no page error', false, String(e)));
  await page.addInitScript(meter);
  if (before) await before(page, context);
  await page.goto(url);
  const last = () => samples[samples.length - 1];
  /** Waits for a new sample that passes `test`; gives it, or null after `ms`. */
  const until = async (test, ms) => {
    const from = samples.length;
    for (const end = Date.now() + ms; Date.now() < end; await sleep(20)) {
      const found = samples.slice(from).find(test);
      if (found) return found;
    }
    return null;
  };
  /** The samples of the next `ms`. */
  const during = async (ms) => {
    const from = samples.length;
    await sleep(ms);
    return samples.slice(from);
  };
  return { page, context, samples, last, until, during, close: () => context.close() };
}

const toStart = (s) => s.prompt === START && !s.opening.playing;
const still = (s) => toStart(s) && !s.running && s.db === null;
const playing = (s) => s.opening.playing;
const selectShown = (s) => s.select?.highlight === 'dash' && s.run === null && s.titleScreen === null;

/** The opening plays within `ms`, with music in every sample from 0.2 to 1 s of it. */
async function startsWithMusic(p, name, ms = 1000) {
  const first = await p.until(playing, ms);
  check(`${name}: the opening starts`, first?.opening.music === 'playing', first?.opening.music);
  await sleep(1300);
  const early = p.samples.filter((s) => s.t >= (first?.t ?? Infinity) && s.opening.playing
    && s.opening.time >= 0.2 && s.opening.time <= 1);
  check(`${name}: music from 0.2 to 1 s`, early.length >= 5 && early.every((s) => s.db > -60),
    early.map((s) => s.db).join(' '));
  return first;
}
async function startsSilent(p, name, from, to) {
  const t0 = Date.now();
  const first = await p.until(playing, to + 500);
  const took = Date.now() - t0;
  check(`${name}: the opening starts, silent`, first?.opening.music === 'silent' && took >= from && took <= to, `${took} ms`);
  return first;
}
const shot = (p, name) => p.page.screenshot({ path: join(SHOTS, `${name}.png`) });
const centre = (r) => [r.x + r.width / 2, r.y + r.height / 2];

const checks = {
  async sc001() {
    const p = await open();
    check('SC-001 title screen within 5 s', (await p.until(toStart, 5000)) !== null);
    const idle = await p.during(60000);
    for (let i = 0; i < 20; i++) { await p.page.mouse.move(300 + i * 30, 300); await sleep(100); }
    const all = [...idle, ...(await p.during(200))];
    check('SC-001 60 s without input, then mouse moves: still and silent', all.length > 500 && all.every(still), `${all.length} samples`);
    for (const i of [0, 1]) {
      const tab = p.context.waitForEvent('page', { timeout: 3000 }).catch(() => null);
      await p.page.mouse.click(...centre(p.last().titleScreen.links[i].rect));
      const opened = await tab;
      check(`SC-001 link ${i + 1} opens its tab`, opened !== null && opened.url() === p.last().titleScreen.links[i].url, opened?.url());
      await opened?.close();
      const after = await p.during(2000);
      check('SC-001 still waits after the link', after.length > 0 && after.every((s) => toStart(s) && s.db === null));
    }
    await p.close();
    const sel = await open(`${ORIGIN}/?debug=1`);
    const onSelect = await sel.during(20000);
    check('SC-001 ?debug=1 alone: the select', onSelect.every((s) => s.titleScreen === null && !playing(s)) && sel.last().select !== null);
    await sel.close();
  },
  // Needs `pnpm relay` in another terminal.
  async room() {
    const host = await open(`${ORIGIN}/?debug=1`);
    await host.until((s) => s.select !== null, 5000);
    await host.page.mouse.click(...centre(host.last().select.friend));
    const menu = await host.until((x) => x.roomScreen?.buttons.some((b) => b.name === 'create'), 3000);
    await host.page.mouse.click(...centre(menu.roomScreen.buttons.find((b) => b.name === 'create').rect));
    const code = await host.page.waitForFunction(() => window.__blocky.snapshot().room?.code ?? null, null, { timeout: 5000 });
    const p = await open(`${URL1}&room=${await code.jsonValue()}`);
    await p.until((s) => s.roomScreen !== null, 5000);
    const all = await p.during(20000);
    check('SC-001 room link: the room', all.every((s) => s.titleScreen === null && !playing(s)) && p.last().roomScreen !== null);
    await p.close();
    await host.close();
  },
  async sc002() {
    const p = await open();
    await p.until(toStart, 5000);
    await sleep(5000);
    await p.page.keyboard.press('Enter');
    await startsWithMusic(p, 'SC-002');
    await sleep(1700);
    await p.page.keyboard.press('Enter');
    check('SC-002 Enter skips to the select', (await p.until(selectShown, 500)) !== null);
    await sleep(1000);
    const quiet = await p.during(1000);
    check('SC-002 silent 1 s later', quiet.every((s) => s.opening.music === 'off' && s.db === null && selectShown(s)));
    await p.page.keyboard.press('Enter');
    check('SC-002 the third Enter starts a run', (await p.until((s) => s.run === 'dash', 1000)) !== null);
    await p.close();
    const m = await open();
    await m.until(toStart, 5000);
    await m.page.keyboard.press('KeyM');
    check('SC-002 M starts the opening', (await m.until(playing, 1000)) !== null);
    await sleep(1000);
    await m.page.keyboard.press('KeyM');
    check('SC-002 M skips it', (await m.until(selectShown, 500)) !== null);
    await sleep(500);
    check('SC-002 M never mutes', m.samples.every((s) => s.muted === false));
    await m.close();
    // A held key: one press, one step. Playwright repeats a key that is pressed again while down.
    const h = await open();
    await h.until(toStart, 5000);
    for (let i = 0; i < 20; i++) { await h.page.keyboard.down('Enter'); await sleep(50); }
    await h.page.keyboard.up('Enter');
    check('FR-002 a held key starts and never skips', playing((await h.during(500)).at(-1)));
    await h.close();
  },
  async sc003() {
    const sel = await open(`${ORIGIN}/?debug=1`, PHONE);
    const cards = (await sel.until((s) => s.select !== null, 5000)).select.cards;
    await sel.close();
    // Phaser cancels the cancelled touch, which Chrome reports as an error.
    const p = await open(URL1, PHONE, { allowed: ['touchcancel'] });
    await p.until(toStart, 5000);
    await sleep(3000);
    const cdp = await p.context.newCDPSession(p.page);
    const [x, y] = centre(cards[1].rect ?? cards[1]);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    const down = await p.during(1000);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    check('FR-002 a cancelled touch starts nothing', (await p.during(500)).every(still));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    check('SC-003 nothing while the finger is down', down.every(still));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await startsWithMusic(p, 'SC-003');
    await p.page.touchscreen.tap(x, y);
    check('SC-003 a tap skips to the select', (await p.until(selectShown, 500)) !== null);
    const rest = await p.during(1000);
    check('SC-003 the skipping tap picks nothing', rest.every((s) => s.run === null));
    await p.page.touchscreen.tap(x, y);
    const run = await p.until((s) => s.run !== null, 1000);
    check('SC-003 a tap on a card starts that hero', run?.run === 'brick', run?.run);
    await p.close();
  },
  async mouse() {
    const p = await open();
    await p.until(toStart, 5000);
    await p.page.mouse.move(640, 300);
    await p.page.mouse.down();
    check('FR-002 nothing while the button is down', (await p.during(500)).every(toStart));
    await p.page.mouse.up();
    await startsWithMusic(p, 'FR-002 a click');
    await p.page.mouse.down();
    check('FR-004 the press of a click skips', (await p.until(selectShown, 500)) !== null);
    await p.page.mouse.up();
    check('FR-004 its release picks nothing', (await p.during(500)).every(selectShown));
    await p.close();
  },
  async sc004() {
    const p = await open();
    await p.until(toStart, 5000);
    await p.page.keyboard.press('Enter');
    const a = await p.until(playing, 1000);
    const end = await p.until((s) => s.prompt === PLAY, 32000);
    check('SC-004 the end after 29.1 to 30.5 s', end !== null && end.t - a.t > 29000 && end.t - a.t < 30600, `${((end?.t - a?.t) / 1000).toFixed(1)} s`);
    await startsWithMusic(p, 'SC-004 replay', 17000);
    const b = p.samples.find((s) => s.t > end.t && playing(s));
    check('SC-004 the replay after 14.5 to 16 s', b && b.t - end.t > 14400 && b.t - end.t < 16100, `${((b?.t - end?.t) / 1000).toFixed(1)} s`);
    await p.until((s) => s.prompt === PLAY, 32000);
    await p.page.keyboard.press('Enter');
    check('SC-004 a key there shows the select', (await p.until(selectShown, 500)) !== null);
    await p.close();
  },
  async sc004stopped() {
    const p = await open();
    await p.until(toStart, 5000);
    await p.page.keyboard.press('Enter');
    await p.until((s) => s.prompt === PLAY, 33000);
    await p.page.evaluate(() => window.__context.suspend());
    await sleep(300);
    const all = await p.during(20000);
    check('SC-004 no replay while the sound is stopped', all.every((s) => s.prompt === PLAY && !playing(s) && !s.running), `${all.length} samples`);
    await p.close();
  },
  async sc005() {
    const p = await open(URL1, DESKTOP, { allowed: ['AudioContext'] });
    await p.until(toStart, 5000);
    await p.page.keyboard.press('Escape');
    const all = await p.during(2000);
    check('SC-005 Esc changes nothing', all.length > 0 && all.every(still));
    await p.page.keyboard.press('Enter');
    await startsWithMusic(p, 'SC-005 Enter after it');
    await p.close();
  },
  async sc006() {
    const mute = (page) => page.addInitScript(() =>
      localStorage.setItem('blocky-survivors.sound', '{"volume":6,"muted":true}'));
    const p = await open(URL1, DESKTOP, { before: mute });
    await p.until(toStart, 5000);
    const keys = () => p.page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
    await p.page.keyboard.press('Enter');
    const stored = await keys();
    const first = await startsSilent(p, 'SC-006 muted', 0, 1000);
    const during = await p.during(2000);
    check('SC-006 muted: silence', during.every((s) => s.db === null && s.opening.music === 'silent'), String(first?.opening.music));
    await p.page.keyboard.press('Enter');
    check('SC-006 muted: the select', (await p.until(selectShown, 500)) !== null);
    check('SC-006 nothing new is saved', (await keys()) === stored, stored);
    await p.page.keyboard.press('Enter');
    check('SC-006 muted: a run', (await p.until((s) => s.run === 'dash', 1000)) !== null);
    await p.close();

    const hold = (gate) => (page) => page.route('**/*.mp3', async (route) => { await gate; await route.continue().catch(() => {}); });
    let release;
    const slow = await open(URL1, DESKTOP, { before: hold(new Promise((r) => { release = r; })) });
    check('SC-006 slow: the title screen shows', (await slow.until(toStart, 5000)) !== null);
    await slow.page.keyboard.press('Enter');
    const loading = await slow.until((s) => s.prompt === LOADING, 1000);
    check('SC-006 slow: Loading the music…', loading !== null);
    await shot(slow, 'loading-1280x720');
    await sleep(Math.max(0, 3000 - (slow.last().t - loading.t) - 500));
    release();
    await startsWithMusic(slow, 'SC-006 slow: the music arrives');
    await slow.close();

    const never = await open(URL1, DESKTOP, { before: hold(new Promise(() => {})) });
    await never.until(toStart, 5000);
    await never.page.keyboard.press('Enter');
    await startsSilent(never, 'SC-006 no answer', 4500, 6000);
    await never.close();
    const quit = await open(URL1, DESKTOP, { before: hold(new Promise(() => {})) });
    await quit.until(toStart, 5000);
    await quit.page.keyboard.press('Enter');
    await quit.until((s) => s.prompt === LOADING, 1000);
    await quit.page.keyboard.press('Enter');
    check('SC-006 a key during the wait: the select', (await quit.until(selectShown, 500)) !== null);
    check('SC-006 and no opening after it', (await quit.during(6000)).every((s) => selectShown(s) && !playing(s)));
    await quit.close();

    const failed = await open(URL1, DESKTOP, { before: (page) => page.route('**/*.mp3', (r) => r.abort()), allowed: ['ERR_FAILED'] });
    await failed.until(toStart, 5000);
    await sleep(1000);
    await failed.page.keyboard.press('Enter');
    await startsSilent(failed, 'SC-006 failed download', 0, 1000);
    await failed.close();

    const w = await open(URL1, DESKTOP, { type: 'webkit' });
    await w.until(toStart, 5000);
    await w.page.keyboard.press('Enter');
    await startsSilent(w, 'SC-006 WebKit without audio', 0, 1000);
    await sleep(500);
    await w.page.keyboard.press('Enter');
    check('SC-006 WebKit: the select', (await w.until(selectShown, 1000)) !== null);
    await sleep(500);
    await w.page.keyboard.press('Enter');
    check('SC-006 WebKit: a run', (await w.until((s) => s.run === 'dash', 1000)) !== null);
    await w.close();
  },
  async screens() {
    for (const [width, height] of [[1280, 720], [390, 844], [844, 390]]) {
      const p = await open(URL1, { viewport: { width, height } });
      await p.until(toStart, 5000);
      const fits = ({ titleScreen: t }) => {
        const rects = [t.name, t.prompt, t.version.rect, ...t.links.map((l) => l.rect)];
        return rects.every((r, i) => r.x >= 0 && r.y >= 0 && r.x + r.width <= width && r.y + r.height <= height
          && rects.slice(i + 1).every((o) => r.x >= o.x + o.width || o.x >= r.x + r.width || r.y >= o.y + o.height || o.y >= r.y + r.height));
      };
      check(`FR-007 "to start" fits ${width}x${height}`, fits(p.last()));
      await shot(p, `start-${width}x${height}`);
      await p.page.keyboard.press('Enter');
      await p.until((s) => s.prompt === PLAY, 33000);
      check(`FR-007 "to play" fits ${width}x${height}`, p.last().titleScreen !== null && fits(p.last()));
      await shot(p, `play-${width}x${height}`);
      await p.close();
    }
  },
  // Playwright keeps its pages visible, so this one drives Chromium over plain CDP.
  async hidden() {
    const port = 9333;
    const browser = await chromium.launch({ channel: 'chromium', args: [`--remote-debugging-port=${port}`] });
    const json = (path, method = 'GET') => fetch(`http://127.0.0.1:${port}/json/${path}`, { method }).then((r) => (path === 'new?about:blank' ? r.json() : r.text()));
    const game = await json('new?about:blank', 'PUT');
    const other = await json('new?about:blank', 'PUT');
    const ws = new WebSocket(game.webSocketDebuggerUrl);
    await new Promise((r) => ws.addEventListener('open', r));
    let id = 0;
    const samples = [];
    const send = (method, params = {}) => ws.send(JSON.stringify({ id: ++id, method, params }));
    ws.addEventListener('message', (m) => {
      const { method, params } = JSON.parse(m.data);
      const text = method === 'Runtime.consoleAPICalled' ? params.args[0]?.value : undefined;
      if (typeof text === 'string' && text.startsWith('@')) samples.push(JSON.parse(text.slice(1)));
    });
    const until = async (test, ms) => {
      const from = samples.length;
      for (const end = Date.now() + ms; Date.now() < end; await sleep(20)) {
        const found = samples.slice(from).find(test);
        if (found) return found;
      }
      return null;
    };
    send('Page.enable'); send('Runtime.enable');
    send('Page.addScriptToEvaluateOnNewDocument', { source: `(${meter})()` });
    await json(`activate/${game.id}`);
    send('Page.navigate', { url: URL1 });
    await until(toStart, 8000);
    const key = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' };
    send('Input.dispatchKeyEvent', { type: 'keyDown', ...key });
    send('Input.dispatchKeyEvent', { type: 'keyUp', ...key });
    check('SC-004 hidden: the opening plays', (await until((s) => s.opening.time > 1, 3000)) !== null);
    await json(`activate/${other.id}`);
    check('SC-004 hidden: the page is hidden', (await until((s) => s.hidden, 3000)) !== null);
    await sleep(2000);
    await json(`activate/${game.id}`);
    const back = await until((s) => !s.hidden, 3000);
    check('SC-004 hidden: back on the title screen', back?.prompt === PLAY && back.opening.music === 'off', `${back?.prompt}, ${back?.opening.music}`);
    const again = await until(playing, 17000);
    check('SC-004 hidden: the replay 14.5 to 16 s later', again !== null && again.t - back.t > 14400 && again.t - back.t < 16100, `${((again?.t - back?.t) / 1000).toFixed(1)} s`);
    ws.close();
    await browser.close();
  },
};

const wanted = process.argv.slice(2);
for (const [name, run] of Object.entries(checks)) {
  if (wanted.length > 0 && !wanted.includes(name)) continue;
  console.log(`--- ${name}`);
  await run().catch((error) => check(name, false, String(error)));
}
for (const browser of Object.values(browsers)) await browser.close();
console.log(failures === 0 ? 'All checks passed.' : `${failures} failed. Screenshots: ${SHOTS}`);
```

<!-- script -->
