import {
  CHAT_PREVIEW_LENGTH,
  DISCLAIMER,
  type MatchDetailResponse,
  type MatchSummary,
} from "@nestly/shared";
import { decryptMessage } from "../../lib/crypto";
import { errors } from "../../lib/errors";
import type { MatchRepository, MatchWithUsersRow } from "./repository";

export interface MatchServiceDeps {
  repo: MatchRepository;
  /** Key used to decrypt the last-message preview. */
  key: Buffer;
}

export interface MatchService {
  list(userId: string): Promise<{ matches: MatchSummary[]; disclaimer: string }>;
  getDetail(userId: string, matchId: string): Promise<MatchDetailResponse>;
}

export function toSummary(
  row: MatchWithUsersRow,
  viewerId: string,
  key: Buffer,
  unreadCount = 0,
): MatchSummary {
  const counterpart = row.user1.id === viewerId ? row.user2 : row.user1;
  const last = row.messages[0];
  const decrypted = last ? decryptMessage(last.ciphertext, key) : null;

  return {
    id: row.id,
    matchedAt: row.matchedAt.toISOString(),
    compatibilityScore: row.compatibilityScore,
    counterpart: {
      userId: counterpart.id,
      displayName: counterpart.displayName,
      avatarUrl: counterpart.avatarUrl,
      bio: counterpart.bio,
      budgetMin: counterpart.compatibility?.budgetMin ?? null,
      budgetMax: counterpart.compatibility?.budgetMax ?? null,
    },
    lastMessageAt: last?.sentAt.toISOString() ?? null,
    lastMessagePreview: decrypted
      ? decrypted.length > CHAT_PREVIEW_LENGTH
        ? `${decrypted.slice(0, CHAT_PREVIEW_LENGTH).trimEnd()}…`
        : decrypted
      : null,
    unreadCount,
  };
}

export function createMatchService(deps: MatchServiceDeps): MatchService {
  const { repo, key } = deps;

  return {
    async list(userId) {
      const [rows, unread] = await Promise.all([
        repo.listForUser(userId),
        repo.unreadCounts(userId),
      ]);
      return {
        matches: rows.map((row) =>
          toSummary(row, userId, key, unread.get(row.id) ?? 0),
        ),
        disclaimer: DISCLAIMER,
      };
    },

    async getDetail(userId, matchId) {
      const row = await repo.findForUser(matchId, userId);
      if (!row) {
        // Non-participants get 404/403 — never another user's conversation.
        throw errors.notFound("Match not found");
      }
      return { match: toSummary(row, userId, key), disclaimer: DISCLAIMER };
    },
  };
}
