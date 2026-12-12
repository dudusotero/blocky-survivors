# Data model: Hero skills

**Plan**: [plan.md](./plan.md) | **Research**: [research.md](./research.md)

## Skill (constant, `src/core/skills.ts`, numbers in `src/core/balance.ts`)

`SKILL_STATS[hero]`, one per hero kind.

| Field | Type | Dash | Brick | Orbit | May be tuned (FR-001) |
|---|---|---|---|---|---|
| `Skill.name` | `SkillKind` = `'zip' \| 'bulwark' \| 'overclock'` | `zip` | `bulwark` | `overclock` | no |
| `Skill.effectTicks` | whole ticks | 0 | 180 | 300 | no |
| `Skill.rechargeTicks` | whole ticks, at least `effectTicks` | 480 | 1200 | 1200 | 420 to 600; 960 to 1500; 960 to 1500 |

| Constant | Value | Range |
|---|---|---|
| `ZIP_DISTANCE` | 120 units | 110 to 130 |
| `BULWARK_PUSH` | 24 units | 16 to 40 |

Overclock's factor is fixed: interval halved and rounded down, satellites' speed doubled.

## Skill use (run state)

`Player.skill`, optional, part of the state hash.

| Field | Type | Rule |
|---|---|---|
| `SkillUse.effect` | whole number, 0 to `effectTicks` | ticks left of the running effect after the last step |
| `SkillUse.recharge` | whole number, 0 to `rechargeTicks` | ticks left of the recharge after the last step |

- **Absent** until that player first uses its skill in the run; then present to the end of the run, as the last key of the player.
- **Ready** = the hero lives and the entry is absent or `recharge` is 0. Derived, never stored.

| Event | `effect` | `recharge` |
|---|---|---|
| Use (in the tick that consumes the press, before the walk) | `effectTicks` | `rechargeTicks` |
| End of every ordinary tick, the one of the use included | −1, not under 0 | −1, not under 0, also while the hero is down |
| The hero falls (contact, attack, burn, give-up in a room) | 0 | unchanged |
| The hero is revived | stays 0 | unchanged |
| Decision step, pause, finished run | unchanged | unchanged |

## Skill press (`InputCommand.skill`)

Optional, `true` or absent, never `false`. It belongs to one tick. Ignored when the skill is not ready and in every step that is not an ordinary tick. Never part of a give-up that stands in for a gone player. On the wire: [contracts/command.md](./contracts/command.md).

## Game events

`GameEventKind` gains `zip`, `bulwark` and `overclock`: one event per use, `player` the user's id, `enemy` null. A press without effect records nothing.

## Pending press (view, `src/input/skillPress.ts`)

| Field | Type | Rule |
|---|---|---|
| `SkillPress.pending` | boolean | set by `press()`; cleared once a command carried it, and by `clear()` when the play controls stop being shown or a run starts |

## HUD part (view, `src/ui/skillLayout.ts`)

| Field | Type | Rule |
|---|---|---|
| `SkillHud.kind` | `'indicator' \| 'button'` | `button` once the page has seen a touch |
| `SkillHud.rect` | CSS px | indicator: 264, 20, 36 × 36; button: `width - 96`, `height - 96`, 72 × 72, hit as a circle |
| `SkillHud.fill` | 0 to 1 | 1 − `recharge` / `rechargeTicks`; 1 when ready |
| `SkillHud.hint` | `'Space'` or null | `'Space'` on the indicator, 12 px, under the icon |

Shown during play: no offer or waiting line, pause, friend's pause or rejoining screen, confirmation or results; the button also needs the chat list closed. Bright ring while `effect` > 0, dimmed while the hero is down.

## Card line

`HERO_TEXT[hero].skill` (`src/ui/text.ts`): the three texts of FR-005. `SelectCardLayout.skill` is a `SelectText` like the card's other lines.
