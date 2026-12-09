# Data model: Give up from the pause screen

Extends the data model of specs 001 to 009. Core types are in `src/core/types.ts`; everything else is view state.

## Core (plain data, in the state hash)

### InputCommand (changed)

| Field | Type | Notes |
|---|---|---|
| `moveX`, `moveY` | integer in [-127, 127] | unchanged |
| `choice` | integer, optional | unchanged: index of the chosen card while an offer is pending |
| `giveUp` | `true`, optional | **new**: this player gives up. Sent only by the scene for the local player, once, when the player confirms. Absent in every other command (never `false`). |

### RunState (changed)

| Field | Type | Notes |
|---|---|---|
| `phase` | `'running' \| 'over'` | unchanged |
| `endReason` | `'died' \| 'gaveUp' \| null` | **new**, right after `phase`: `null` while `phase === 'running'`; `'died'` set with `phase = 'over'` when every hero's health reached zero in a tick; `'gaveUp'` set by a give-up step. Never changes once set. |

Invariants: `phase === 'over'` ⇔ `endReason !== null`. An over run holds no offer (`player.offer === null` for every player).

### Step order (`stepRun`, research.md R2)

1. Run over → return `false`, nothing changes (choices and give-ups included).
2. Every player's command has `giveUp: true` → **give-up step**: `events = []`; every `offer = null`; `phase = 'over'`; `endReason = 'gaveUp'`; record `gameOver` (player -1); return `true`. The tick and every other field stay as they were.
3. Any pending offer → `applyChoices` decision step (unchanged).
4. Ordinary tick (unchanged); a death sets `phase = 'over'` and `endReason = 'died'` and records `gameOver`.

### State transitions

```text
running ──(tick: every hero at 0 health)──▶ over / died
running ──(give-up step, offer pending or not)──▶ over / gaveUp
over ──(anything)──▶ over (unchanged)
```

## View state (never in the run state)

### Pause view (in `GameScene`)

| State | Shown | Leaves by |
|---|---|---|
| `pause` | Paused label, hint naming Q, Options, Mute, **Give up**, build list | P/Esc/Enter/Space or a tap elsewhere → running; O or Options → Options; M or Mute → mute toggles; **Q or Give up → `confirm`** |
| `confirm` | "Give up this run?", "Y to give up · N or Esc to go back", **Give up** and **Back** (highlight, starts on Back) | after 0.5 s: Y, or Enter/Space on Give up, or Give up tapped → give-up step → results; N/Esc/P, or Enter/Space on Back, or Back tapped → `pause`; arrows and A/D move the highlight; other keys and taps outside the buttons do nothing; M toggles mute and stays |

Confirmation fields: `shownAt` (scene time from which it accepts input, `null` while the page is hidden), `highlight` (`'giveUp' | 'back'`), `press` (`{ pointerId, target }` of a press that started on a button, or `null`).

### Pause layout (`src/ui/pauseLayout.ts`)

- `PauseLayout.buttons` gains `giveUp: ButtonRect`; `pauseLayout(...)` gains a `hero: ButtonRect` parameter (research.md R5).
- New `GiveUpLayout`: `frame` (`'centred' | 'side'`), `heading` (centre point and font size 32 or 24), `hint` (top centre and wrap width), `buttons: { giveUp, back }` (research.md R7).
- `heroScreenRect(width, height, half): ButtonRect` in `src/render/view.ts` (research.md R6).

### Results

Unchanged rows, buttons and best-time rule; the heading reads `TEXT.gaveUp` when `endReason === 'gaveUp'`, else `TEXT.gameOver`.

## Saved data

Unchanged: `localStorage['blocky-survivors.best']` (hero → whole seconds). A given-up run is recorded by the same `recordRun` call as a death (FR-004).
