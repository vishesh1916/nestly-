import { beforeEach, describe, expect, it } from "vitest";
import type { SwipeCache, SwipeQuota } from "../../lib/swipe-cache";
import { createSwipeService, type SwipeService } from "./service";
import type { MatchRow, SwipeRepository, SwipeRow, SwipeTarget } from "./types";

const ME = "11111111-1111-4111-8111-111111111111";
const THEM = "22222222-2222-4222-8222-222222222222";

const lifestyle = {
  cleanliness: 3,
  sleepSchedule: 3,
  guestFrequency: 3,
  noiseTolerance: 3,
  wfhDays: 3,
  temperaturePref: 3,
  cookingFrequency: 3,
  sharedMeals: 3,
};

class FakeCache implements SwipeCache {
  readonly kind = "memory" as const;
  readonly likes = new Set<string>();
  quotaOk = true;
  async markSwipe(userId: string, targetId: string, direction: "LIKE" | "PASS") {
    if (direction === "LIKE") this.likes.add(`${userId}>${targetId}`);
  }
  async hasLiked(userId: string, targetId: string) {
    return this.likes.has(`${userId}>${targetId}`);
  }
  async consumeSwipeQuota(): Promise<SwipeQuota> {
    return { allowed: this.quotaOk, count: 1, limit: 200 };
  }
}

interface FakeRepo extends SwipeRepository {
  swipes: SwipeRow[];
  matches: MatchRow[];
  blocked: boolean;
  targets: Map<string, SwipeTarget>;
}

function createFakeRepo(): FakeRepo {
  const repository: FakeRepo = {
    swipes: [],
    matches: [],
    blocked: false,
    targets: new Map([[THEM, { id: THEM, isPaused: false, verificationStatus: "EMAIL_VERIFIED" }]]),
    async findUser(userId) {
      return repository.targets.get(userId) ?? null;
    },
    async isBlocked() {
      return repository.blocked;
    },
    async findSwipe(swiperId, swipedId) {
      return (
        repository.swipes.find((s) => s.swiperId === swiperId && s.swipedId === swipedId) ??
        null
      );
    },
    async findByIdempotencyKey(key) {
      return repository.swipes.find((s) => s.idempotencyKey === key) ?? null;
    },
    async createSwipe({ swiperId, swipedId, direction, idempotencyKey }) {
      const existing = repository.swipes.find(
        (s) => s.swiperId === swiperId && s.swipedId === swipedId,
      );
      if (existing) return { row: existing, created: false };
      const row: SwipeRow = {
        swiperId,
        swipedId,
        direction,
        idempotencyKey,
        createdAt: new Date(),
      };
      repository.swipes.push(row);
      return { row, created: true };
    },
    async hasLiked(swiperId, swipedId) {
      return repository.swipes.some(
        (s) => s.swiperId === swiperId && s.swipedId === swipedId && s.direction === "LIKE",
      );
    },
    async findMatchBetween(a, b) {
      const [u1, u2] = [a, b].sort();
      return (
        repository.matches.find((m) => m.user1Id === u1 && m.user2Id === u2) ?? null
      );
    },
    async upsertMatch(a, b, score) {
      const existing = await repository.findMatchBetween(a, b);
      if (existing) return existing;
      const [user1Id, user2Id] = [a, b].sort() as [string, string];
      const match: MatchRow = {
        id: "33333333-3333-4333-8333-333333333333",
        user1Id,
        user2Id,
        compatibilityScore: score,
        matchedAt: new Date(),
      };
      repository.matches.push(match);
      return match;
    },
    async findLifestyle() {
      return lifestyle;
    },
  };
  return repository;
}

describe("swipe service", () => {
  let repo: FakeRepo;
  let cache: FakeCache;
  let service: SwipeService;

  beforeEach(() => {
    repo = createFakeRepo();
    cache = new FakeCache();
    service = createSwipeService({ repo, cache });
  });

  const like = (target = THEM, key = "key-0001-abcd") =>
    ({ targetUserId: target, direction: "LIKE" as const, idempotencyKey: key });

  it("records a one-way like without a match", async () => {
    const result = await service.record(ME, like());
    expect(result).toEqual({ matched: false });
    expect(repo.swipes).toHaveLength(1);
    expect(cache.likes.has(`${ME}>${THEM}`)).toBe(true);
  });

  it("creates a canonical match when the like is mutual", async () => {
    await repo.createSwipe({
      swiperId: THEM,
      swipedId: ME,
      direction: "LIKE",
      idempotencyKey: "their-key-0001",
    });
    await cache.markSwipe(THEM, ME, "LIKE");

    const result = await service.record(ME, like());
    expect(result.matched).toBe(true);
    expect(result.matchId).toBeTruthy();
    expect(result.compatibilityScore).toBe(100);
    expect(repo.matches).toHaveLength(1);
    expect(repo.matches[0]?.user1Id).toBe(ME < THEM ? ME : THEM);
  });

  it("still finds the match when the cache is cold (Postgres backstop)", async () => {
    await repo.createSwipe({
      swiperId: THEM,
      swipedId: ME,
      direction: "LIKE",
      idempotencyKey: "their-key-0002",
    });
    // Cache never saw their like (e.g. Redis restarted).
    const result = await service.record(ME, like());
    expect(result.matched).toBe(true);
  });

  it("does not match a pass", async () => {
    await repo.createSwipe({
      swiperId: THEM,
      swipedId: ME,
      direction: "LIKE",
      idempotencyKey: "their-key-0003",
    });
    const result = await service.record(ME, {
      targetUserId: THEM,
      direction: "PASS",
      idempotencyKey: "key-pass-0001",
    });
    expect(result.matched).toBe(false);
    expect(repo.matches).toHaveLength(0);
  });

  it("replays the same idempotency key without writing twice", async () => {
    repo.swipes.push({
      swiperId: THEM,
      swipedId: ME,
      direction: "LIKE",
      idempotencyKey: "their-key-0004",
      createdAt: new Date(),
    });
    const first = await service.record(ME, like());
    const second = await service.record(ME, like());

    expect(second.replayed).toBe(true);
    expect(second.matchId).toBe(first.matchId);
    expect(repo.swipes.filter((s) => s.swiperId === ME)).toHaveLength(1);
    expect(repo.matches).toHaveLength(1);
  });

  it("treats a re-swipe on the same person as a replay", async () => {
    await service.record(ME, like());
    const again = await service.record(ME, like(THEM, "another-key-99"));
    expect(again.replayed).toBe(true);
    expect(repo.swipes.filter((s) => s.swiperId === ME)).toHaveLength(1);
  });

  it("rejects a reused idempotency key that belongs to another swipe", async () => {
    await service.record(ME, like());
    await expect(
      service.record(ME, like("44444444-4444-4444-8444-444444444444", "key-0001-abcd")),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("rejects swiping yourself", async () => {
    await expect(service.record(ME, like(ME))).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });

  it("rejects a blocked user", async () => {
    repo.blocked = true;
    await expect(service.record(ME, like())).rejects.toMatchObject({ statusCode: 403 });
  });

  it("rejects an unknown or paused target", async () => {
    await expect(
      service.record(ME, like("55555555-5555-4555-8555-555555555555")),
    ).rejects.toMatchObject({ statusCode: 404 });

    repo.targets.set(THEM, { id: THEM, isPaused: true, verificationStatus: "EMAIL_VERIFIED" });
    await expect(service.record(ME, like())).rejects.toMatchObject({ statusCode: 403 });
  });

  it("enforces the daily swipe limit", async () => {
    cache.quotaOk = false;
    await expect(service.record(ME, like())).rejects.toMatchObject({
      statusCode: 429,
      code: "RATE_LIMITED",
    });
    expect(repo.swipes).toHaveLength(0);
  });
});
