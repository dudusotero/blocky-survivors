# Data Model: Touch joystick on either side

No run state, input command or saved data changes (FR-008). The only data touched is view state of the touch adapter and a test-mode view field.

## TouchJoystick (view state, `src/input/joystick.ts`)

Unchanged fields: `originX`, `originY` (base centre, CSS px), `knobX`, `knobY` (knob centre, held inside `JOYSTICK_RADIUS` 64), the steering pointer id, the drag offset.

| Operation | Before | After |
|---|---|---|
| `press(pointer, screenWidth)` | takes a touch pointer on the left half when none steers | `press(pointer)`: takes any touch pointer when none steers |
| `move(pointer)` | follows only the steering pointer | unchanged |
| `release(pointer)` | hides on the steering pointer's release | unchanged |
| `reset()` | hides whatever pointer holds it | unchanged |
| `command()` | drag → axes (dead zone 8, full at 64) | unchanged |

Rules (unit-tested, SC-001): a pointer with `wasTouch` false is never taken; while one pointer steers, another is neither taken nor followed, and its release does not hide the joystick.

## JoystickSnapshot (test mode, `src/debug/api.ts`)

| Field | Type | Meaning |
|---|---|---|
| `baseX`, `baseY` | number | base centre, where the thumb landed (`originX`, `originY`), CSS px |
| `knobX`, `knobY` | number | knob centre, CSS px |

`snapshot().joystick` is this object while scene `game` is on top and the joystick is drawn, otherwise null. Drawn means: a touch steers, the run is not paused (pause screen or give-up confirmation), not over, and no offer is shown. Not part of the run state or its hash.
