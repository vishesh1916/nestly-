import type { PrismaClient } from "@prisma/client";
import { getPrisma } from "../../lib/prisma";
import type { MatchRow, SwipeRepository, SwipeRow } from "./types";

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: string }).code === "P2002"
  );
}

export function createSwipeRepository(client?: PrismaClient): SwipeRepository {
  const db = (): Promise<PrismaClient> => (client ? Promise.resolve(client) : getPrisma());

  return {
    async findUser(userId) {
      const prisma = await db();
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, isPaused: true, verificationStatus: true },
      });
      return user ?? null;
    },

    async isBlocked(a, b) {
      const prisma = await db();
      const count = await prisma.block.count({
        where: {
          OR: [
            { blockerId: a, blockedId: b },
            { blockerId: b, blockedId: a },
          ],
        },
      });
      return count > 0;
    },

    async findSwipe(swiperId, swipedId) {
      const prisma = await db();
      const row = await prisma.swipe.findUnique({
        where: { swiperId_swipedId: { swiperId, swipedId } },
      });
      return (row as SwipeRow | null) ?? null;
    },

    async findByIdempotencyKey(key) {
      const prisma = await db();
      const row = await prisma.swipe.findUnique({ where: { idempotencyKey: key } });
      return (row as SwipeRow | null) ?? null;
    },

    async createSwipe({ swiperId, swipedId, direction, idempotencyKey }) {
      const prisma = await db();
      try {
        const row = await prisma.swipe.create({
          data: { swiperId, swipedId, direction, idempotencyKey },
        });
        return { row: row as SwipeRow, created: true };
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        // Unique key backstop: replaying a swipe is not an error.
        const existing = await prisma.swipe.findUnique({
          where: { swiperId_swipedId: { swiperId, swipedId } },
        });
        if (!existing) throw error;
        return { row: existing as SwipeRow, created: false };
      }
    },

    async hasLiked(swiperId, swipedId) {
      const prisma = await db();
      const row = await prisma.swipe.findUnique({
        where: { swiperId_swipedId: { swiperId, swipedId } },
        select: { direction: true },
      });
      return row?.direction === "LIKE";
    },

    async findMatchBetween(a, b) {
      const prisma = await db();
      const [user1Id, user2Id] = [a, b].sort();
      const row = await prisma.match.findUnique({
        where: { user1Id_user2Id: { user1Id: user1Id!, user2Id: user2Id! } },
      });
      return (row as MatchRow | null) ?? null;
    },

    async upsertMatch(a, b, score) {
      const prisma = await db();
      const [user1Id, user2Id] = [a, b].sort();
      const row = await prisma.match.upsert({
        where: { user1Id_user2Id: { user1Id: user1Id!, user2Id: user2Id! } },
        create: {
          user1Id: user1Id!,
          user2Id: user2Id!,
          compatibilityScore: score,
        },
        update: {},
      });
      return row as MatchRow;
    },

    async findLifestyle(userId) {
      const prisma = await db();
      return prisma.compatibilityProfile.findUnique({
        where: { userId },
        select: {
          cleanliness: true,
          sleepSchedule: true,
          guestFrequency: true,
          noiseTolerance: true,
          wfhDays: true,
          temperaturePref: true,
          cookingFrequency: true,
          sharedMeals: true,
        },
      });
    },
  };
}
