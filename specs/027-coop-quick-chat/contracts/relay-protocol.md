# Contract: relay protocol (changes to specs 021 and 022)

Extends `specs/021-online-coop/contracts/relay-protocol.md` and `specs/022-coop-revive-four/contracts/relay-protocol.md`; everything there holds unless changed here. The relay itself does not change: it forwards `fwd` data without reading it (`relay/rooms.ts`), so neither `pnpm relay` nor the relay Worker needs a change or a deploy.

## Peer messages (inside `fwd.data`)

One kind is added:

| kind | fields | meaning |
|---|---|---|
| `chat` | `msg`: integer 0 to 7 | the sender's preset message `msg` (FR-001); shown as a bubble tagged with the `fwd`'s `from` |

Example frame from a browser: `{"kind":"fwd","data":{"kind":"chat","msg":1}}` (45 bytes); as forwarded: `{"kind":"fwd","from":1,"data":{"kind":"chat","msg":1}}` (54 bytes), far under the 1024-byte limit.

Rules:

- Checked exactly like every peer message: exactly the fields `kind` and `msg`, `msg` an integer 0 to 7; anything else makes the receiving page end its session as Connection lost (spec 021).
- A page sends at most one `chat` a second (FR-004), so chat adds at most 1 frame a second to the about 22 a page sends in a run, and at most 180 requests to the 3,960 a player-hour costs on the relay Worker (spec 023: 3,600 messages / 20 messages a request).
- `chat` never enters the lockstep session: it carries no step, waits for no step, is never held for a rejoining page's new session and never changes a run or its hash.
- A page that receives `chat` while it shows neither the room screen nor a co-op run (or while it waits for its run state after a rejoin) drops it.
- Pages of one release share the same kinds. A PR preview page and a production page of the same version can share a room on the deployed relay until the release that ships chat; there a `chat` from the preview ends the production page's session as Connection lost (research R13, outside normal play).
