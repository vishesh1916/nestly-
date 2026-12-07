/** One decrypted chat message as returned to a participant. */
export interface ChatMessage {
  id: string;
  matchId: string;
  senderId: string;
  body: string;
  sentAt: string;
}

export interface ChatHistoryResponse {
  matchId: string;
  /** The caller's id, so the thread can align its own bubbles without a second request. */
  currentUserId: string;
  messages: ChatMessage[];
  counterpart: {
    userId: string;
    displayName: string;
    avatarUrl: string | null;
    /** Their launch area, or null for a custom pin. */
    areaLabel: string | null;
    /** "Same area", "2–5 km away", … or null when either pin is missing. */
    distanceBand: string | null;
  };
}

/** Server → client socket frames. */
export type ChatSocketEvent =
  | { type: "ready" }
  | { type: "message"; message: ChatMessage }
  | { type: "read"; userId: string; at: string }
  | { type: "error"; code: string; message: string };

export interface NotificationSummary {
  unreadMessages: number;
  unreadMatches: number;
  matches: Array<{
    matchId: string;
    displayName: string;
    avatarUrl: string | null;
    unreadCount: number;
  }>;
}
