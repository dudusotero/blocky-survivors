# Data Model: Numbers on the health and experience bars

Nothing in the run state changes (FR-005). Everything below is view-only and derived on each frame.

## HUD layout (`src/ui/hudLayout.ts`, changed)

| Field | Before | After |
|---|---|---|
| `health` | x 16, y 20, 240 × 12 | x 16, y 20, 240 × 16 (y 20 to 36) |
| `xp` | x 16, y 36, 240 × 8 | x 16, y 40, 240 × 14 (y 40 to 54) |
| `level` | x 16, y 48, 60 × 20 | x 16, y 58, 60 × 20 (y 58 to 78) |
| `slots` | y 72 to 172 | y 82 to 182 (same size, pitch and x) |
| `timer`, `pause` | unchanged | unchanged |

The bar width stays `min(240, width − 3·16 − 56)`, which is 240 at every supported size.

New exported constants: `HEALTH_TEXT_SIZE` 14, `XP_TEXT_SIZE` 12, `LEVEL_BOTTOM` 78, `SLOTS_BOTTOM` 182 (computed from the other constants). `bossHudLayout.ts` and `pauseLayout.ts` import the last two instead of their own copies.

## Bar text (view, `GameScene`)

| Field | Type | Rule |
|---|---|---|
| `text` | string | health: `healthBarText(health, maxHealth(player))` = `⌈health⌉ / max`; experience: `xpBarText(xp, level)` = `⌊xp⌋ / xpToNext(level)` |
| `fontSize` | number | 14 (health), 12 (experience), CSS px |
| `bar` | `{ x, y, width, height }` | the bar's rectangle from `hudLayout`, CSS px |

Drawn centred in its bar, bold, `#f5f7fa` with a 3 px `#0b0c10` outline, above the fill; follows the local player (`state.players[localId]`). Never saved, never in the run state.

## Snapshot additions (test mode)

- `snapshot().hudBars`: `{ health: BarText, xp: BarText } | null` (null unless scene `game` is on top).
- `snapshot().run.players[i].maxHealth`: number, `maxHealth(p)` from `src/core/stats.ts`.

See [contracts/debug-api.md](./contracts/debug-api.md).
