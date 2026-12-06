import {
  API_ERROR_CODES,
  SWIPE_DAILY_LIMIT,
  computeCompatibility,
  toLifestyleVector,
  type SwipeDirection,
  type SwipeResponse,
} from "@nestly/shared";
import { AppError, errors } from "../../lib/errors";
import type { SwipeCache } from "../../lib/swipe-cache";
import type { MatchRow, SwipeRepository, SwipeRow } from "./types";

export interface SwipeServiceDeps {
  repo: SwipeRepository;
  cache: SwipeCache;
}

export interface RecordSwipeInput {
  targetUserId: string;
  direction: SwipeDirection;
  idempotencyKey: string;
}

export interface SwipeService {
  record(userId: string, input: RecordSwipeInput): Promise<SwipeResponse>;
}

export function createSwipeService(deps: SwipeServiceDeps): SwipeService {
  const { repo, cache } = deps;

  function replay(row: SwipeRow, match: MatchRow | null): SwipeResponse {
    return {
      matched: match !== null,
      ...(match ? { matchId: match.id, compatibilityScore: match.compatibilityScore } : {}),
      replayed: true,
    };
  }

  return {
    async record(userId, input) {
      if (input.targetUserId === userId) {
        throw errors.validation("You cannot swipe on your own profile");
      }

      // ---- idempotency --------------------------------------------------
      const byKey = await repo.findByIdempotencyKey(input.idempotencyKey);
      if (byKey) {
        if (byKey.swiperId !== userId || byKey.swipedId !== input.targetUserId) {
          throw errors.conflict("That idempotency key was already used for another swipe");
        }
        return replay(byKey, await repo.findMatchBetween(userId, input.targetUserId));
      }

      const existingPair = await repo.findSwipe(userId, input.targetUserId);
      if (existingPair) {
        // A second swipe on the same person is a no-op, not a new like.
        return replay(existingPair, await repo.findMatchBetween(userId, input.targetUserId));
      }

      // ---- eligibility --------------------------------------------------
      const target = await repo.findUser(input.targetUserId);
      if (!target) throw errors.notFound("That profile no longer exists");
      if (target.isPaused) throw errors.forbidden("That account is paused");
      if (await repo.isBlocked(userId, input.targetUserId)) {
        throw errors.forbidden("You cannot interact with this account");
      }

      // ---- abuse limit (200 swipes/day) ---------------------------------
      const quota = await cache.consumeSwipeQuota(userId, SWIPE_DAILY_LIMIT);
      if (!quota.allowed) {
        throw new AppError(
          429,
          API_ERROR_CODES.RATE_LIMITED,
          "You have reached today's swipe limit. Come back tomorrow.",
        );
      }

      // ---- persist ------------------------------------------------------
      const { row, created } = await repo.createSwipe({
        swiperId: userId,
        swipedId: input.targetUserId,
        direction: input.direction,
        idempotencyKey: input.idempotencyKey,
      });

      if (!created) {
        return replay(row, await repo.findMatchBetween(userId, input.targetUserId));
      }

      await cache.markSwipe(userId, input.targetUserId, input.direction);

      if (input.direction === "PASS") {
        return { matched: false };
      }

      // ---- mutual like detection ---------------------------------------
      // Redis SISMEMBER is the fast path; Postgres is the source of truth so a
      // cold cache (or a Redis outage) can never lose a match.
      const cachedLike = await cache.hasLiked(input.targetUserId, userId);
      const mutual = cachedLike || (await repo.hasLiked(input.targetUserId, userId));
      if (!mutual) {
        return { matched: false };
      }

      const [mine, theirs] = await Promise.all([
        repo.findLifestyle(userId),
        repo.findLifestyle(input.targetUserId),
      ]);
      const score = computeCompatibility(
        toLifestyleVector(mine),
        toLifestyleVector(theirs),
      ).percentage;

      const match = await repo.upsertMatch(userId, input.targetUserId, score);
      return { matched: true, matchId: match.id, compatibilityScore: score };
    },
  };
}
