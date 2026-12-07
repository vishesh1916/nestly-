import type { LifestyleKey } from "../constants";

export type SwipeDirection = "LIKE" | "PASS";

/** One candidate in the discovery deck. */
export interface DeckCandidate {
  userId: string;
  displayName: string;
  avatarUrl: string;
  /** Already truncated to DECK_BIO_PREVIEW_LENGTH. */
  bio: string;
  matchPercentage: number;
  /** Their launch area, e.g. "Gomti Nagar, Lucknow". Null for a custom pin. */
  areaLabel: string | null;
  /** "Same area", "2–5 km away", … Never an exact distance. */
  distanceBand: string | null;
  budgetRange: { min: number; max: number };
  moveInDate: string;
  leaseMonths: number;
  verificationStatus: "EMAIL_VERIFIED" | "ID_VERIFIED";
  /** Extension: raw lifestyle values so the card can render habit pills. */
  lifestyle: Partial<Record<LifestyleKey, number>>;
  habits: string[];
}

export interface DeckResponse {
  candidates: DeckCandidate[];
  disclaimer: string;
}

export interface SwipeRequest {
  targetUserId: string;
  direction: SwipeDirection;
  idempotencyKey: string;
}

export interface SwipeResponse {
  matched: boolean;
  matchId?: string;
  compatibilityScore?: number;
  /** True when this call replayed an earlier swipe (idempotency key or pair). */
  replayed?: boolean;
}

export interface MatchCounterpart {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  budgetMin: number | null;
  budgetMax: number | null;
  /** Their launch area, or null for a custom pin. */
  areaLabel: string | null;
  /** "Same area", "2–5 km away", … or null when either pin is missing. */
  distanceBand: string | null;
}

export interface MatchSummary {
  id: string;
  matchedAt: string;
  compatibilityScore: number;
  counterpart: MatchCounterpart;
  lastMessageAt: string | null;
  /** Decrypted preview, "encrypted at rest" — never an E2EE claim. */
  lastMessagePreview: string | null;
  unreadCount: number;
}

export interface MatchDetailResponse {
  match: MatchSummary;
  disclaimer: string;
}
