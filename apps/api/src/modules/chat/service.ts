import {
  CHAT_HISTORY_LIMIT,
  MAX_MESSAGE_LENGTH,
  describeProximity,
  type ChatHistoryResponse,
  type ChatMessage,
  type NotificationSummary,
} from "@nestly/shared";
import { decryptMessage, encryptMessage } from "../../lib/crypto";
import { errors } from "../../lib/errors";
import type { RealtimeBus } from "../../lib/realtime";
import type { ChatRepository, MatchParticipants, MessageRow } from "./types";

export interface ChatServiceDeps {
  repo: ChatRepository;
  realtime: RealtimeBus;
  /** AES-256-GCM key for message bodies at rest. */
  key: Buffer;
}

export interface ChatService {
  assertParticipant(matchId: string, userId: string): Promise<MatchParticipants>;
  history(userId: string, matchId: string, limit?: number): Promise<ChatHistoryResponse>;
  send(userId: string, matchId: string, body: string): Promise<ChatMessage>;
  markRead(userId: string, matchId: string): Promise<{ readAt: string }>;
  notifications(userId: string): Promise<NotificationSummary>;
}

function toMessage(row: MessageRow, body: string): ChatMessage {
  return {
    id: row.id,
    matchId: row.matchId,
    senderId: row.senderId,
    body,
    sentAt: row.sentAt.toISOString(),
  };
}

/**
 * Chat is only available to the two people in the match. Every method takes the
 * caller's id from the session and never from the request body.
 */
export function createChatService(deps: ChatServiceDeps): ChatService {
  const { repo, realtime, key } = deps;

  async function assertParticipant(
    matchId: string,
    userId: string,
  ): Promise<MatchParticipants> {
    const match = await repo.findMatch(matchId);
    if (!match) throw errors.notFound("Match not found");
    if (match.user1Id !== userId && match.user2Id !== userId) {
      throw errors.forbidden("You are not part of this conversation");
    }
    return match;
  }

  return {
    assertParticipant,

    async history(userId, matchId, limit = CHAT_HISTORY_LIMIT) {
      await assertParticipant(matchId, userId);
      const [rows, participants] = await Promise.all([
        repo.listMessages(matchId, limit),
        repo.findParticipants(matchId),
      ]);

      const counterpart =
        participants?.user1.id === userId ? participants.user2 : participants?.user1;
      if (!counterpart) throw errors.notFound("Match not found");

      // Label the header on the server: the thread never receives a pin.
      const pins = await repo.findLocations([userId, counterpart.id]);

      const messages = rows.flatMap((row) => {
        const body = decryptMessage(row.ciphertext, key);
        return body === null ? [] : [toMessage(row, body)];
      });

      return {
        matchId,
        currentUserId: userId,
        messages,
        counterpart: {
          userId: counterpart.id,
          displayName: counterpart.displayName,
          avatarUrl: counterpart.avatarUrl,
          ...describeProximity(
            pins.get(userId) ?? null,
            pins.get(counterpart.id) ?? null,
          ),
        },
      };
    },

    async send(userId, matchId, body) {
      const clean = body.trim();
      if (clean.length === 0) throw errors.validation("Write a message first");
      if (clean.length > MAX_MESSAGE_LENGTH) {
        throw errors.validation("That message is too long");
      }

      await assertParticipant(matchId, userId);

      const row = await repo.createMessage({
        matchId,
        senderId: userId,
        ciphertext: encryptMessage(clean, key),
      });

      // Sending implies you have read everything before it.
      await repo.markRead(matchId, userId, row.sentAt);

      const message = toMessage(row, clean);
      await realtime.publish(matchId, { type: "message", message });
      return message;
    },

    async markRead(userId, matchId) {
      await assertParticipant(matchId, userId);
      const at = new Date();
      await repo.markRead(matchId, userId, at);
      await realtime.publish(matchId, {
        type: "read",
        userId,
        at: at.toISOString(),
      });
      return { readAt: at.toISOString() };
    },

    async notifications(userId) {
      const conversations = await repo.conversationSummary(userId);
      const withUnread = conversations.filter((row) => Number(row.unreadCount) > 0);

      return {
        unreadMessages: withUnread.reduce(
          (total, row) => total + Number(row.unreadCount),
          0,
        ),
        unreadMatches: withUnread.length,
        matches: withUnread.slice(0, 5).map((row) => ({
          matchId: row.matchId,
          displayName: row.displayName,
          avatarUrl: row.avatarUrl,
          unreadCount: Number(row.unreadCount),
        })),
      };
    },
  };
}
