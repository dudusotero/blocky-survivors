// The few Cloudflare Workers runtime types relay/worker.ts uses (specs/023-relay-online research.md
// R1), instead of the large @cloudflare/workers-types package. Everything lives inside the module
// declaration, so nothing here changes the game's global DOM types; the runtime's global
// `WebSocketPair` is reached through `globalThis` in worker.ts with the types below.
declare module 'cloudflare:workers' {
  /** A Durable Object's identity. */
  export interface DurableObjectId {
    toString(): string;
  }

  /** What a Worker calls to reach one Durable Object. */
  export interface DurableObjectStub {
    fetch(request: Request): Promise<Response>;
  }

  /** A Durable Object binding (`durable_objects.bindings` in wrangler.jsonc). */
  export interface DurableObjectNamespace {
    idFromName(name: string): DurableObjectId;
    get(id: DurableObjectId, options?: { locationHint?: string }): DurableObjectStub;
  }

  /** The object's own state; the relay never uses its storage. */
  export interface DurableObjectState {
    readonly id: DurableObjectId;
  }

  /** Base class of a Durable Object. */
  export abstract class DurableObject<Env = unknown> {
    protected readonly ctx: DurableObjectState;
    protected readonly env: Env;
    constructor(ctx: DurableObjectState, env: Env);
    fetch?(request: Request): Response | Promise<Response>;
  }

  /** The Workers WebSocket: accepted by the Worker itself (no hibernation). */
  export interface WorkerWebSocket {
    accept(): void;
    send(message: string): void;
    close(code?: number, reason?: string): void;
    addEventListener(
      type: 'message',
      listener: (event: { data: string | ArrayBuffer }) => void,
    ): void;
    addEventListener(type: 'close' | 'error', listener: () => void): void;
  }

  /** `new WebSocketPair()`: `0` goes back to the page in the 101 answer, `1` stays here. */
  export interface WebSocketPairConstructor {
    new (): { 0: WorkerWebSocket; 1: WorkerWebSocket };
  }
}
