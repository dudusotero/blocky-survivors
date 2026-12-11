// The WebSocket adapter of online co-op (specs/021-online-coop research.md R12): the only file of
// the game that touches `WebSocket`. Text frames in and out; everything else is the coop service's.

/** What the coop service hears from its socket. */
export interface SocketHandlers {
  onOpen(): void;
  onMessage(text: string): void;
  /** The socket closed on its own (error, relay stopped); never called after `close()`. */
  onClose(): void;
}

/** An open or opening connection to the relay. */
export interface Socket {
  /** Sends a text frame; dropped unless the socket is open. */
  send(text: string): void;
  /** Closes the socket; no handler is called afterwards. */
  close(): void;
}

/** Signature of `connect`, so tests can supply in-memory connections. */
export type Connect = (address: string, handlers: SocketHandlers) => Socket;

/** Opens a WebSocket to `address`. */
export const connect: Connect = (address, handlers) => {
  let live = true;
  let socket: WebSocket;
  try {
    socket = new WebSocket(address);
  } catch {
    // An address the browser refuses closes at once, as a failed connection does.
    queueMicrotask(() => {
      if (live) handlers.onClose();
    });
    return {
      send() {},
      close() {
        live = false;
      },
    };
  }
  socket.onopen = () => {
    if (live) handlers.onOpen();
  };
  socket.onmessage = (event: MessageEvent) => {
    if (live && typeof event.data === 'string') handlers.onMessage(event.data);
  };
  socket.onclose = () => {
    if (!live) return;
    live = false;
    handlers.onClose();
  };
  return {
    send(text) {
      if (live && socket.readyState === WebSocket.OPEN) socket.send(text);
    },
    close() {
      live = false;
      socket.close();
    },
  };
};
