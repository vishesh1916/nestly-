import {
  REDIS_KEYS,
  REDIS_SWIPE_SET_TTL_SECONDS,
  SWIPE_DAILY_LIMIT,
  type SwipeDirection,
} from "@nestly/shared";

export interface SwipeQuota {
  allowed: boolean;
  count: number;
  limit: number;
}

/**
 * Fast swipe state. Postgres remains the source of truth: the cache is an
 * optimisation for `SISMEMBER`-fast mutual-like detection, and the unique
 * constraints on Swipe/Match are the backstop.
 */
export interface SwipeCache {
  readonly kind: "redis" | "memory";
  markSwipe(userId: string, targetId: string, direction: SwipeDirection): Promise<void>;
  hasLiked(userId: string, targetId: string): Promise<boolean>;
  consumeSwipeQuota(userId: string, limit?: number): Promise<SwipeQuota>;
}

interface MemorySet {
  values: Set<string>;
  expiresAt: number | null;
}

class MemorySwipeCache implements SwipeCache {
  readonly kind = "memory" as const;
  private readonly sets = new Map<string, MemorySet>();
  private readonly counters = new Map<string, { count: number; expiresAt: number }>();

  private setFor(key: string, ttlSeconds: number | null): MemorySet {
    const now = Date.now();
    const existing = this.sets.get(key);
    if (existing && (existing.expiresAt === null || existing.expiresAt > now)) {
      return existing;
    }
    const created: MemorySet = {
      values: new Set<string>(),
      expiresAt: ttlSeconds === null ? null : now + ttlSeconds * 1000,
    };
    this.sets.set(key, created);
    return created;
  }

  async markSwipe(
    userId: string,
    targetId: string,
    direction: SwipeDirection,
  ): Promise<void> {
    const key =
      direction === "LIKE" ? REDIS_KEYS.liked(userId) : REDIS_KEYS.passed(userId);
    this.setFor(key, REDIS_SWIPE_SET_TTL_SECONDS).values.add(targetId);
    if (direction === "LIKE") {
      this.setFor(REDIS_KEYS.likesReceived(targetId), null).values.add(userId);
    }
  }

  async hasLiked(userId: string, targetId: string): Promise<boolean> {
    return this.setFor(REDIS_KEYS.likesReceived(userId), null).values.has(targetId);
  }

  async consumeSwipeQuota(
    userId: string,
    limit = SWIPE_DAILY_LIMIT,
  ): Promise<SwipeQuota> {
    const now = Date.now();
    const key = REDIS_KEYS.swipeRate(userId);
    const existing = this.counters.get(key);
    if (!existing || existing.expiresAt <= now) {
      const fresh = { count: 1, expiresAt: now + 24 * 60 * 60 * 1000 };
      this.counters.set(key, fresh);
      return { allowed: true, count: 1, limit };
    }
    existing.count += 1;
    return { allowed: existing.count <= limit, count: existing.count, limit };
  }
}

interface RedisLikeClient {
  sadd(key: string, member: string): Promise<number>;
  expire(key: string, seconds: number): Promise<number>;
  sismember(key: string, member: string): Promise<number>;
  incr(key: string): Promise<number>;
}

class RedisSwipeCache implements SwipeCache {
  readonly kind = "redis" as const;
  private readonly fallback: MemorySwipeCache;

  constructor(
    private readonly client: RedisLikeClient,
    fallback: MemorySwipeCache,
  ) {
    this.fallback = fallback;
  }

  async markSwipe(
    userId: string,
    targetId: string,
    direction: SwipeDirection,
  ): Promise<void> {
    try {
      const key =
        direction === "LIKE" ? REDIS_KEYS.liked(userId) : REDIS_KEYS.passed(userId);
      await this.client.sadd(key, targetId);
      await this.client.expire(key, REDIS_SWIPE_SET_TTL_SECONDS);
      if (direction === "LIKE") {
        await this.client.sadd(REDIS_KEYS.likesReceived(targetId), userId);
      }
    } catch {
      await this.fallback.markSwipe(userId, targetId, direction);
    }
  }

  async hasLiked(userId: string, targetId: string): Promise<boolean> {
    try {
      return (await this.client.sismember(REDIS_KEYS.likesReceived(userId), targetId)) === 1;
    } catch {
      // Redis is optional: the service also checks Postgres.
      return this.fallback.hasLiked(userId, targetId);
    }
  }

  async consumeSwipeQuota(
    userId: string,
    limit = SWIPE_DAILY_LIMIT,
  ): Promise<SwipeQuota> {
    try {
      const key = REDIS_KEYS.swipeRate(userId);
      const count = await this.client.incr(key);
      if (count === 1) {
        await this.client.expire(key, 24 * 60 * 60);
      }
      return { allowed: count <= limit, count, limit };
    } catch {
      return this.fallback.consumeSwipeQuota(userId, limit);
    }
  }
}

/**
 * Connects to Redis when REDIS_URL is reachable; otherwise returns the
 * in-memory cache (correct, just not shared across API instances).
 */
export async function createSwipeCache(redisUrl?: string): Promise<SwipeCache> {
  const memory = new MemorySwipeCache();
  if (!redisUrl) {
    return memory;
  }

  try {
    const { default: Redis } = await import("ioredis");
    const client = new Redis(redisUrl, {
      lazyConnect: true,
      connectTimeout: 1000,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
    });
    client.on("error", () => {
      // Swallow: every call falls back to memory / Postgres.
    });
    await client.connect();
    await client.ping();
    return new RedisSwipeCache(client as unknown as RedisLikeClient, memory);
  } catch {
    return memory;
  }
}
