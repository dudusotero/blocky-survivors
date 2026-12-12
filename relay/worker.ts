// The online co-op relay as a Cloudflare Worker (specs/023-relay-online data-model.md "Relay
// Worker", research.md R1, R2): the Worker hands every WebSocket upgrade to one Durable Object,
// which holds the shared room table (relay/rooms.ts) through the frame-driven hub (relay/hub.ts).
// Pages from other origins get 403 before the object is reached (relay/origin.ts); when the room
// table refuses a connection (100 open, all with a seat) the object answers 503 without a socket
// (contracts/relay-worker.md "Connection").
// Standard WebSocket API (no hibernation, so the rooms stay in memory while any socket is open),
// no storage, no console output, no alarm or interval.
import {
  DurableObject,
  type DurableObjectNamespace,
  type WebSocketPairConstructor,
  type WorkerWebSocket,
} from 'cloudflare:workers';
import { createHub, type Hub } from './hub';
import { originAllowed } from './origin';
import { createRooms, type Connection } from './rooms';

interface Env {
  readonly ROOMS: DurableObjectNamespace;
  /** `local` only under `pnpm relay:worker`; anything else means deployed. */
  readonly RELAY_MODE?: string;
}

/** The answer that hands the page its end of the socket. */
interface UpgradeInit extends ResponseInit {
  webSocket: WorkerWebSocket;
}

const { WebSocketPair } = globalThis as unknown as { WebSocketPair: WebSocketPairConstructor };

/** A whole number in [0, n) from the runtime's cryptographic random source. */
function randomIndex(n: number): number {
  const limit = Math.floor(0x100000000 / n) * n;
  const word = new Uint32Array(1);
  do crypto.getRandomValues(word);
  while (word[0]! >= limit);
  return word[0]! % n;
}

function isUpgrade(request: Request): boolean {
  return request.headers.get('Upgrade')?.toLowerCase() === 'websocket';
}

export default {
  fetch(request: Request, env: Env): Response | Promise<Response> {
    if (!isUpgrade(request)) return new Response(null, { status: 426 });
    const mode = env.RELAY_MODE === 'local' ? 'local' : 'deployed';
    if (!originAllowed(request.headers.get('Origin'), mode)) {
      return new Response(null, { status: 403 });
    }
    const rooms = env.ROOMS.get(env.ROOMS.idFromName('rooms'), { locationHint: 'enam' });
    return rooms.fetch(request);
  },
};

/** The one Durable Object: every room lives here, in memory only. */
export class RelayRooms extends DurableObject<Env> {
  private readonly hub: Hub = createHub(createRooms(randomIndex));

  override fetch(request: Request): Response {
    if (!isUpgrade(request)) return new Response(null, { status: 426 });
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    const conn: Connection = {
      send: (text) => {
        try {
          server.send(text);
        } catch {
          // Already closing: the close event tells the hub.
        }
      },
      close: () => {
        try {
          server.close(1000);
        } catch {
          // Already closed.
        }
      },
    };
    if (!this.hub.open(conn, Date.now())) return new Response(null, { status: 503 });
    server.accept();
    server.addEventListener('message', (event) => {
      // The game sends only text: a binary frame closes the connection.
      if (typeof event.data === 'string') this.hub.frame(conn, event.data, Date.now());
      else {
        conn.close();
        this.hub.close(conn, Date.now());
      }
    });
    server.addEventListener('close', () => this.hub.close(conn, Date.now()));
    server.addEventListener('error', () => this.hub.close(conn, Date.now()));
    const init: UpgradeInit = { status: 101, webSocket: client };
    return new Response(null, init);
  }
}
