import type { GeoPoint } from "@nestly/shared";

export interface MatchParticipants {
  id: string;
  user1Id: string;
  user2Id: string;
}

export interface MessageRow {
  id: string;
  matchId: string;
  senderId: string;
  ciphertext: string;
  sentAt: Date;
}

export interface ChatParticipant {
  id: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface ConversationRow {
  matchId: string;
  unreadCount: number;
  displayName: string;
  avatarUrl: string | null;
}

export interface CreateMessageInput {
  matchId: string;
  senderId: string;
  ciphertext: string;
}

export interface ChatRepository {
  findMatch(matchId: string): Promise<MatchParticipants | null>;
  /** Pins for the two participants, used only for a server-computed label. */
  findLocations(userIds: string[]): Promise<Map<string, GeoPoint>>;
  findParticipants(
    matchId: string,
  ): Promise<{ user1: ChatParticipant; user2: ChatParticipant } | null>;
  createMessage(input: CreateMessageInput): Promise<MessageRow>;
  /** Oldest → newest, capped at `limit` most recent messages. */
  listMessages(matchId: string, limit: number): Promise<MessageRow[]>;
  markRead(matchId: string, userId: string, at: Date): Promise<void>;
  conversationSummary(userId: string): Promise<ConversationRow[]>;
}
