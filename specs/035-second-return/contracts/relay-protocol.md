# Contract: relay protocol, what the relay reads of a return

Extends `specs/022-coop-revive-four/contracts/relay-protocol.md` and `specs/033-open-rooms/contracts/relay-protocol.md`; everything there holds unless changed here. No message, field, limit or error is new.

| Message | What changes in the relay |
|---|---|
| `fwd` with `data { kind: 'rejoinAt', player, step }` | Forwarded as before. The relay also keeps `step` as the last one named for `player` |
| `state` with `data.step` | Forwarded as before to a seat that waits for its run, except a run for an earlier return: its step is at or before the highest step named for `player` before they took the seat, and has not been named since. That one is dropped without an answer, like a state for an empty seat, and the seat goes on waiting |

The relay reads nothing else of `fwd.data` and `state.data`. A `rejoinAt` without a seat number and a whole step is forwarded and not kept; a `state` without a step is forwarded.

**What a page must do**, as every page since spec 022 does: send `rejoinAt` before the `state` of the same return, on the same connection.

Example, a guest who returns twice: `returned {1}` → host `rejoinAt {1, 275}` → guest lost and back, `returned {1}` → host's `state {step: 275}`: dropped → host `rejoinAt {1, 338}` → `state {step: 338}`: to the guest.
