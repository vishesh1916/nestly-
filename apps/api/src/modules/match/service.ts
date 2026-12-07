import {
  CHAT_PREVIEW_LENGTH,
  DISCLAIMER,
  describeProximity,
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
      // Filled in by the caller, which has both pins.
      areaLabel: null,
      distanceBand: null,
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

  /** Adds the server-computed area band to every counterpart in one pass. */
  function withProximity(
    matches: MatchSummary[],
    pins: Map<string, { lat: number; lng: number }>,
    viewerId: string,
  ): MatchSummary[] {
    const mine = pins.get(viewerId) ?? null;
    return matches.map((match) => ({
      ...match,
      counterpart: {
        ...match.counterpart,
        ...describeProximity(mine, pins.get(match.counterpart.userId) ?? null),
      },
    }));
  }

  return {
    async list(userId) {
      const [rows, unread] = await Promise.all([
        repo.listForUser(userId),
        repo.unreadCounts(userId),
      ]);
      const summaries = rows.map((row) =>
        toSummary(row, userId, key, unread.get(row.id) ?? 0),
      );
      const pins = await repo.findLocations([
        userId,
        ...summaries.map((summary) => summary.counterpart.userId),
      ]);
      return {
        matches: withProximity(summaries, pins, userId),
        disclaimer: DISCLAIMER,
      };
    },

    async getDetail(userId, matchId) {
      const row = await repo.findForUser(matchId, userId);
      if (!row) {
        // Non-participants get 404/403 — never another user's conversation.
        throw errors.notFound("Match not found");
      }
      const summary = toSummary(row, userId, key);
      const pins = await repo.findLocations([userId, summary.counterpart.userId]);
      return {
        match: withProximity([summary], pins, userId)[0]!,
        disclaimer: DISCLAIMER,
      };
    },
  };
}
