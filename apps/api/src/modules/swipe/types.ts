import type { SwipeDirection } from "@nestly/shared";

export interface SwipeRow {
  swiperId: string;
  swipedId: string;
  direction: SwipeDirection;
  idempotencyKey: string | null;
  createdAt: Date;
}

export interface MatchRow {
  id: string;
  user1Id: string;
  user2Id: string;
  compatibilityScore: number;
  matchedAt: Date;
}

export interface SwipeTarget {
  id: string;
  isPaused: boolean;
  verificationStatus: "UNVERIFIED" | "EMAIL_VERIFIED" | "ID_VERIFIED";
}

export interface CreateSwipeInput {
  swiperId: string;
  swipedId: string;
  direction: SwipeDirection;
  idempotencyKey: string;
}

export interface SwipeRepository {
  findUser(userId: string): Promise<SwipeTarget | null>;
  isBlocked(a: string, b: string): Promise<boolean>;
  findSwipe(swiperId: string, swipedId: string): Promise<SwipeRow | null>;
  findByIdempotencyKey(key: string): Promise<SwipeRow | null>;
  /** Returns the created row, or the existing row when the pair already exists. */
  createSwipe(input: CreateSwipeInput): Promise<{ row: SwipeRow; created: boolean }>;
  hasLiked(swiperId: string, swipedId: string): Promise<boolean>;
  findMatchBetween(a: string, b: string): Promise<MatchRow | null>;
  upsertMatch(user1Id: string, user2Id: string, score: number): Promise<MatchRow>;
  findLifestyle(userId: string): Promise<Record<string, number> | null>;
}
