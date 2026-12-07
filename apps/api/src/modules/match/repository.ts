import type { PrismaClient } from "@prisma/client";
import type { GeoPoint } from "@nestly/shared";
import { getPrisma } from "../../lib/prisma";
import { readUserLocations } from "../../lib/user-locations";

const counterpartSelect = {
  id: true,
  displayName: true,
  avatarUrl: true,
  bio: true,
  compatibility: { select: { budgetMin: true, budgetMax: true } },
} as const;

const matchInclude = {
  user1: { select: counterpartSelect },
  user2: { select: counterpartSelect },
  messages: {
    take: 1,
    orderBy: { sentAt: "desc" },
    select: { sentAt: true, ciphertext: true },
  },
} as const;

export interface MatchWithUsersRow {
  id: string;
  user1Id: string;
  user2Id: string;
  compatibilityScore: number;
  matchedAt: Date;
  user1: {
    id: string;
    displayName: string;
    avatarUrl: string | null;
    bio: string | null;
    compatibility: { budgetMin: number; budgetMax: number } | null;
  };
  user2: {
    id: string;
    displayName: string;
    avatarUrl: string | null;
    bio: string | null;
    compatibility: { budgetMin: number; budgetMax: number } | null;
  };
  messages: Array<{ sentAt: Date; ciphertext: string }>;
}

export interface MatchRepository {
  listForUser(userId: string): Promise<MatchWithUsersRow[]>;
  findForUser(matchId: string, userId: string): Promise<MatchWithUsersRow | null>;
  /** Unread message count per match id, for the viewer. */
  unreadCounts(userId: string): Promise<Map<string, number>>;
  /** Pins for the viewer and their counterparts, for server-side labels. */
  findLocations(userIds: string[]): Promise<Map<string, GeoPoint>>;
}

export function createMatchRepository(client?: PrismaClient): MatchRepository {
  const db = (): Promise<PrismaClient> => (client ? Promise.resolve(client) : getPrisma());

  return {
    async listForUser(userId) {
      const prisma = await db();
      const rows = await prisma.match.findMany({
        where: { OR: [{ user1Id: userId }, { user2Id: userId }] },
        include: matchInclude,
        relationLoadStrategy: "join",
        orderBy: { matchedAt: "desc" },
        take: 100,
      });
      return rows;
    },

    async findForUser(matchId, userId) {
      const prisma = await db();
      const row = await prisma.match.findFirst({
        where: {
          id: matchId,
          OR: [{ user1Id: userId }, { user2Id: userId }],
        },
        include: matchInclude,
        relationLoadStrategy: "join",
      });
      return row;
    },

    async unreadCounts(userId) {
      const prisma = await db();
      const rows = await prisma.$queryRaw<Array<{ matchId: string; unread: number }>>`
        SELECT
          m.id AS "matchId",
          COUNT(msg.id) FILTER (
            WHERE msg."senderId" <> ${userId}::uuid
              AND msg."sentAt" > COALESCE(
                CASE WHEN m."user1Id" = ${userId}::uuid THEN m."user1ReadAt" ELSE m."user2ReadAt" END,
                TIMESTAMP 'epoch'
              )
          )::int AS "unread"
        FROM "Match" m
        LEFT JOIN "Message" msg ON msg."matchId" = m.id
        WHERE m."user1Id" = ${userId}::uuid OR m."user2Id" = ${userId}::uuid
        GROUP BY m.id
      `;
      return new Map(rows.map((row) => [row.matchId, Number(row.unread)]));
    },

    async findLocations(userIds) {
      const prisma = await db();
      return readUserLocations(prisma, userIds);
    },
  };
}
