import { EventEmitter } from "node:events";
import type Redis from "ioredis";
import { chatChannel, type ChatSocketEvent } from "@nestly/shared";

export type RealtimeHandler = (event: ChatSocketEvent) => void;

/**
 * Per-match publish/subscribe. Redis Pub/Sub is used when REDIS_URL is
 * reachable so several API instances see each other's messages; otherwise a
 * process-local emitter keeps a single-instance deployment working.
 *
 * Redis outages are survivable at runtime: the clients reconnect with a
 * bounded backoff, and a failed broadcast is logged and swallowed because the
 * message itself is already committed to Postgres. The sender is echoed their
 * own message by the socket route, so a Redis blip never turns into a 500 and
 * never loses a message.
 */
export interface RealtimeBus {
  readonly kind: "redis" | "memory";
  publish(matchId: string, event: ChatSocketEvent): Promise<void>;
  subscribe(matchId: string, handler: RealtimeHandler): Promise<() => void>;
  /** True while Redis cannot deliver live events (messages are still persisted). */
  isDegraded(): boolean;
}

/** Minimal logging surface so the API can pass Fastify's pino instance. */
export interface RealtimeLogger {
  info(obj: Record<string, unknown>, message: string): void;
  warn(obj: Record<string, unknown>, message: string): void;
  error(obj: Record<string, unknown>, message: string): void;
}

const NOOP_LOGGER: RealtimeLogger = {
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
};

/**
 * Bounded reconnect: fast at first, capped at 5s, and after 12 attempts the
 * client stops retrying and logs an error. Returning `null` from ioredis'
 * retryStrategy is what makes the bound real — an unbounded strategy keeps a
 * socket churning forever, which looks healthy while chat is silently dead.
 */
const MAX_RECONNECT_ATTEMPTS = 12;
const RECONNECT_BASE_MS = 250;
const RECONNECT_MAX_MS = 5_000;

function reconnectDelay(attempt: number): number {
  return Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** Math.max(0, attempt - 1));
}

class MemoryBus implements RealtimeBus {
  readonly kind = "memory" as const;
  private readonly emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(0);
  }

  isDegraded(): boolean {
    return false;
  }

  async publish(matchId: string, event: ChatSocketEvent): Promise<void> {
    this.emitter.emit(chatChannel(matchId), event);
  }

  async subscribe(matchId: string, handler: RealtimeHandler): Promise<() => void> {
    const channel = chatChannel(matchId);
    this.emitter.on(channel, handler);
    return () => {
      this.emitter.off(channel, handler);
    };
  }
}

/**
 * No per-call fallback here: the transport is chosen once at boot. A transient
 * outage is handled by reconnecting and by not failing the write path.
 */
class RedisBus implements RealtimeBus {
  readonly kind = "redis" as const;
  private readonly handlers = new Map<string, Set<RealtimeHandler>>();
  private degraded = false;

  constructor(
    private readonly publisher: Redis,
    private readonly subscriber: Redis,
    private readonly log: RealtimeLogger,
  ) {
    this.subscriber.on("message", (channel: string, raw: string) => {
      const handlers = this.handlers.get(channel);
      if (!handlers) return;

      let event: ChatSocketEvent;
      try {
        event = JSON.parse(raw) as ChatSocketEvent;
      } catch {
        return;
      }
      for (const handler of handlers) handler(event);
    });

    this.watch(this.publisher, "publisher");
    this.watch(this.subscriber, "subscriber");
  }

  private watch(client: Redis, role: "publisher" | "subscriber"): void {
    client.on("ready", () => {
      if (this.degraded) {
        this.degraded = false;
        this.log.info({ role }, "Redis Pub/Sub reconnected: live chat delivery restored");
      }
    });

    client.on("reconnecting", (delay: number) => {
      this.degraded = true;
      this.log.warn(
        { role, retryInMs: delay, channels: this.handlers.size },
        "Redis Pub/Sub connection lost: reconnecting (chat messages are still saved)",
      );
    });

    client.on("end", () => {
      this.degraded = true;
      this.log.error(
        { role, channels: this.handlers.size },
        "Redis Pub/Sub gave up reconnecting: messages still save and the sender is echoed, but other participants receive nothing live until Redis is reachable and the API restarts",
      );
    });

    client.on("error", (error: Error) => {
      // A single ECONNRESET would otherwise spam; reconnect/end carry the story.
      if (!this.degraded) {
        this.degraded = true;
        this.log.warn({ role, err: error }, "Redis Pub/Sub error: live chat delivery is paused");
      }
    });
  }

  isDegraded(): boolean {
    return this.degraded || statusOf(this.publisher) !== "ready";
  }

  async publish(matchId: string, event: ChatSocketEvent): Promise<void> {
    try {
      await this.publisher.publish(chatChannel(matchId), JSON.stringify(event));
    } catch (error) {
      // The message row is already committed. Failing the request here would
      // show the sender an error for a message that actually saved, so the
      // failure is logged and the write path continues.
      this.degraded = true;
      this.log.error(
        { err: error, matchId },
        "Chat broadcast failed: message saved, other participants were not notified live",
      );
    }
  }

  async subscribe(matchId: string, handler: RealtimeHandler): Promise<() => void> {
    const channel = chatChannel(matchId);
    let handlers = this.handlers.get(channel);

    if (!handlers) {
      handlers = new Set();
      this.handlers.set(channel, handlers);
      try {
        await this.subscriber.subscribe(channel);
      } catch (error) {
        this.handlers.delete(channel);
        this.log.error({ err: error, channel }, "Could not subscribe to a chat channel");
        throw error;
      }
    }

    handlers.add(handler);

    return () => {
      const current = this.handlers.get(channel);
      if (!current) return;
      current.delete(handler);
      if (current.size === 0) {
        this.handlers.delete(channel);
        void this.subscriber.unsubscribe(channel).catch(() => undefined);
      }
    };
  }
}

const CONNECT_TIMEOUT_MS = 1_000;
/** Boot is allowed to wait this long for Redis before falling back to memory. */
const BOOT_GRACE_MS = 3_000;

/** ioredis types narrow `status` after a compare, so read it through a helper. */
function statusOf(client: Redis): string {
  return client.status;
}

async function connectedWithin(client: Redis, timeoutMs: number): Promise<boolean> {
  if (statusOf(client) === "ready") return true;

  const result = await Promise.race([
    client.connect().then(() => true),
    new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), timeoutMs);
      timer.unref?.();
    }),
  ]).catch(() => false);

  return result && statusOf(client) === "ready";
}

export async function createRealtimeBus(
  redisUrl?: string,
  log: RealtimeLogger = NOOP_LOGGER,
): Promise<RealtimeBus> {
  if (!redisUrl) return new MemoryBus();

  const { default: RedisClient } = await import("ioredis");
  const options = {
    lazyConnect: true,
    connectTimeout: CONNECT_TIMEOUT_MS,
    // Fail fast while reconnecting instead of queueing commands forever; every
    // caller either tolerates the failure or has Postgres as its fallback.
    maxRetriesPerRequest: 2,
    retryStrategy: (attempt: number) => {
      if (attempt > MAX_RECONNECT_ATTEMPTS) {
        log.error(
          { attempts: MAX_RECONNECT_ATTEMPTS },
          "Redis Pub/Sub reconnect attempts exhausted: live chat delivery is paused until Redis returns and the API restarts",
        );
        return null;
      }
      return reconnectDelay(attempt);
    },
  } as const;

  const publisher = new RedisClient(redisUrl, options);
  const subscriber = new RedisClient(redisUrl, options);
  publisher.on("error", () => undefined);
  subscriber.on("error", () => undefined);

  const [publisherReady, subscriberReady] = await Promise.all([
    connectedWithin(publisher, BOOT_GRACE_MS),
    connectedWithin(subscriber, BOOT_GRACE_MS),
  ]);

  if (!publisherReady || !subscriberReady) {
    log.warn(
      { redisUrl: redisUrl.replace(/\/\/[^@]*@/, "//***@") },
      "Redis Pub/Sub is unreachable at boot: falling back to in-process fan-out (fine for one API instance)",
    );
    publisher.disconnect();
    subscriber.disconnect();
    return new MemoryBus();
  }

  log.info({}, "Redis Pub/Sub connected: chat fan-out is shared across API instances");
  return new RedisBus(publisher, subscriber, log);
}
