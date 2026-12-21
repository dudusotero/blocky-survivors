# Contract: relay protocol, the count of a run

Extends `specs/035-second-return/contracts/relay-protocol.md`; everything there holds unless changed here. No message, error or limit is new, and nothing the pages receive changes.

| Message | What changes |
|---|---|
| page → relay `state { to, data, seen? }` | New optional field `seen`: how many `returned` notices for player `to` arrived on the sending connection. Never forwarded: the seat still gets `{ kind: 'state', data }` |
| relay → page `returned { player, namer? }` | Unchanged. The relay counts each one it sends, per connection and player |

**The relay's rule** for a `state` to a seat that waits for its run:

- `seen` is a whole number of at least 0: the run passes only when `seen` is at least 1 and equals the number of `returned` notices for `to` the relay has sent to that connection; otherwise it is dropped without an answer.
- `seen` is absent or anything else (fractional, negative, not a number): spec 035's step rule decides, as for a page of v0.29. No error is sent.

The relay reads nothing else of the run.

**What a page must do**: count the `returned` notices per player on its current socket (0 for a new socket) and send that count with every `state`.

Example, three players, a guest who returns twice while the run waits: `returned {1}` (host's count 1) → host `rejoinAt {1, 900}`, `state {to: 1, seen: 1}` → guest lost and back, `returned {1}` (count 2) → the `state` with `seen: 1` arrives: dropped → host `rejoinAt {1, 900}`, `state {to: 1, seen: 2}`: to the guest.
