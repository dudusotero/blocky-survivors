// The local relay's WebSocket adapter (specs/021-online-coop research.md R1): one `ws` server per
// loopback address, so nothing outside this machine can reach it, each frame handed to the pure
// room table. Every second it pings every connection (a pong counts as heard), sends each one the
// relay's `alive` and lets the room table count silence and held seats (specs/022-coop-revive-four
// research.md R6, R8). The room table's limits hold here too (specs/023-relay-online research.md
// R4): a connection the table refuses (100 open) is closed at once, and one closed by a limit is
// gone as any closed connection.
// It prints one start-up line and nothing about rooms, messages or addresses.
import { randomInt } from 'node:crypto';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';
import { createRooms, type Connection } from './rooms';

/** Default port of `pnpm relay`. */
export const RELAY_PORT = 8787;
/**
 * Hard cap on a frame: a larger one closes the connection; the 1 KB and 256 KB rules are the room
 * table's (specs/022-coop-revive-four contracts/relay-protocol.md).
 */
const MAX_PAYLOAD = 270336;
const HOSTS = ['127.0.0.1', '::1'];
/** Ping, `alive` and silence check period. */
const BEAT_MS = 1000;
const ALIVE = JSON.stringify({ kind: 'alive' });

/** The port from `--port <n>`, `RELAY_PORT` without it, or an error message. */
export function parsePort(args: readonly string[]): number | string {
  if (args.length === 0) return RELAY_PORT;
  const value = args[0] === '--port' && args.length === 2 ? args[1]! : '';
  const port = /^\d{1,5}$/.test(value) ? Number(value) : 0;
  if (port < 1 || port > 65535) return 'Usage: pnpm relay [--port <1-65535>]';
  return port;
}

function text(data: RawData): string {
  if (Array.isArray(data)) return Buffer.concat(data).toString('utf8');
  return Buffer.from(data as ArrayBuffer).toString('utf8');
}

function listen(host: string, port: number, onReady: (server: WebSocketServer | null) => void) {
  const server = new WebSocketServer({ host, port, maxPayload: MAX_PAYLOAD });
  server.once('listening', () => onReady(server));
  server.once('error', () => {
    server.close();
    onReady(null);
  });
  return server;
}

/**
 * Starts the relay on every loopback address that is available at `port`; resolves with a function
 * that stops it, or rejects when no address could be bound.
 */
export async function startRelay(port: number): Promise<() => void> {
  const rooms = createRooms(randomInt);
  const servers = await Promise.all(
    HOSTS.map((host) => new Promise<WebSocketServer | null>((done) => listen(host, port, done))),
  );
  const live = servers.filter((server): server is WebSocketServer => server !== null);
  if (live.length === 0) throw new Error(`The relay could not listen on port ${port}.`);
  const sockets = new Set<WebSocket>();
  for (const server of live) {
    server.on('error', () => {});
    server.on('connection', (socket) => {
      const conn: Connection = {
        send: (message) => socket.send(message),
        close: () => socket.close(),
      };
      if (!rooms.open(conn, Date.now())) {
        socket.close();
        return;
      }
      sockets.add(socket);
      socket.on('message', (data, isBinary) =>
        rooms.receive(conn, isBinary ? '' : text(data), Date.now()),
      );
      socket.on('pong', () => rooms.heard(conn, Date.now()));
      socket.on('close', () => {
        sockets.delete(socket);
        rooms.close(conn, Date.now());
      });
      socket.on('error', () => {});
    });
  }
  const beat = setInterval(() => {
    for (const socket of sockets) {
      if (socket.readyState !== socket.OPEN) continue;
      socket.ping();
      socket.send(ALIVE);
    }
    rooms.tick(Date.now());
  }, BEAT_MS);
  process.stdout.write(`Relay listening on ws://localhost:${port}\n`);
  return () => {
    clearInterval(beat);
    for (const server of live) {
      for (const client of server.clients) client.terminate();
      server.close();
    }
  };
}
