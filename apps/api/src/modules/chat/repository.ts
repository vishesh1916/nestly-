import type { PrismaClient } from "@prisma/client";
import { getPrisma } from "../../lib/prisma";
import { readUserLocations } from "../../lib/user-locations";
import type {
  ChatParticipant,
  ChatRepository,
  ConversationRow,
  CreateMessageInput,
  MatchParticipants,
  MessageRow,
} from "./types";

const participantSelect = {
  id: true,
  displayName: true,
  avatarUrl: true,
} as const;

export function createChatRepository(client?: PrismaClient): ChatRepository {
  const db = (): Promise<PrismaClient> => (client ? Promise.resolve(client) : getPrisma());

  return {
    async findMatch(matchId) {
      const prisma = await db();
      const match = await prisma.match.findUnique({
        where: { id: matchId },
        select: { id: true, user1Id: true, user2Id: true },
      });
      return (match as MatchParticipants | null) ?? null;
    },

    async findParticipants(matchId) {
      const prisma = await db();
      const match = await prisma.match.findUnique({
        where: { id: matchId },
        select: {
          user1: { select: participantSelect },
          user2: { select: participantSelect },
        },
      });
      if (!match) return null;
      return {
        user1: match.user1 as ChatParticipant,
        user2: match.user2 as ChatParticipant,
      };
    },

    async findLocations(userIds) {
      const prisma = await db();
      return readUserLocations(prisma, userIds);
    },

    async createMessage({ matchId, senderId, ciphertext }: CreateMessageInput) {
      const prisma = await db();
      const row = await prisma.message.create({
        data: { matchId, senderId, ciphertext },
        select: {
          id: true,
          matchId: true,
          senderId: true,
          ciphertext: true,
          sentAt: true,
        },
      });
      return row as MessageRow;
    },

    async listMessages(matchId, limit) {
      const prisma = await db();
      const rows = await prisma.message.findMany({
        where: { matchId },
        orderBy: { sentAt: "desc" },
        take: limit,
        select: {
          id: true,
          matchId: true,
          senderId: true,
          ciphertext: true,
          sentAt: true,
        },
      });
      return (rows as MessageRow[]).reverse();
    },

    async markRead(matchId, userId, at) {
      const prisma = await db();
      // One statement, scoped to the caller's own side of the match.
      await prisma.$executeRaw`
        UPDATE "Match"
        SET "user1ReadAt" = CASE WHEN "user1Id" = ${userId}::uuid THEN ${at}::timestamp ELSE "user1ReadAt" END,
            "user2ReadAt" = CASE WHEN "user2Id" = ${userId}::uuid THEN ${at}::timestamp ELSE "user2ReadAt" END
        WHERE id = ${matchId}::uuid
          AND ("user1Id" = ${userId}::uuid OR "user2Id" = ${userId}::uuid)
      `;
    },

    async conversationSummary(userId) {
      const prisma = await db();
      const rows = await prisma.$queryRaw<ConversationRow[]>`
        SELECT
          m.id AS "matchId",
          COUNT(msg.id) FILTER (
            WHERE msg."senderId" <> ${userId}::uuid
              AND msg."sentAt" > COALESCE(
                CASE WHEN m."user1Id" = ${userId}::uuid THEN m."user1ReadAt" ELSE m."user2ReadAt" END,
                TIMESTAMP 'epoch'
              )
          )::int AS "unreadCount",
          other."displayName" AS "displayName",
          other."avatarUrl" AS "avatarUrl"
        FROM "Match" m
        JOIN "User" other
          ON other.id = CASE
               WHEN m."user1Id" = ${userId}::uuid THEN m."user2Id"
               ELSE m."user1Id"
             END
        LEFT JOIN "Message" msg ON msg."matchId" = m.id
        WHERE m."user1Id" = ${userId}::uuid OR m."user2Id" = ${userId}::uuid
        GROUP BY m.id, other."displayName", other."avatarUrl"
        ORDER BY MAX(msg."sentAt") DESC NULLS LAST, m."matchedAt" DESC
      `;
      return rows;
    },
  };
}
