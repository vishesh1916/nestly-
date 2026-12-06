import type {
  ChatHistoryResponse,
  ChatMessage,
  ChatSocketEvent,
} from "@nestly/shared";
import { apiFetch } from "./api";

/**
 * Next.js rewrites do not proxy WebSocket upgrades, so the socket connects to
 * the API origin directly. Cookies ignore ports but not sites: the session
 * cookie belongs to the web origin, so the handshake carries a short-lived,
 * match-scoped token fetched over the same-origin `/api` rewrite instead.
 */
const API_ORIGIN = process.env.NEXT_PUBLIC_API_ORIGIN ?? "http://127.0.0.1:4000";

export function fetchChatHistory(matchId: string): Promise<ChatHistoryResponse> {
  return apiFetch<ChatHistoryResponse>(`/matches/${matchId}/messages`);
}

/** REST fallback when the socket is unavailable. */
export function postChatMessage(matchId: string, body: string): Promise<ChatMessage> {
  return apiFetch<ChatMessage>(`/matches/${matchId}/messages`, {
    method: "POST",
    body: JSON.stringify({ body }),
  });
}

export function markChatRead(matchId: string): Promise<{ readAt: string }> {
  return apiFetch<{ readAt: string }>(`/matches/${matchId}/read`, { method: "POST" });
}

function fetchChatToken(matchId: string): Promise<string> {
  return apiFetch<{ token: string }>(
    `/chat/token?matchId=${encodeURIComponent(matchId)}`,
  ).then((payload) => payload.token);
}

export type ChatSocketStatus = "connecting" | "open" | "closed";

export interface ChatConnection {
  /** False when the socket is not open (caller should use the REST fallback). */
  send(body: string): boolean;
  close(): void;
}

export interface ChatSocketHandlers {
  onEvent(event: ChatSocketEvent): void;
  onStatus(status: ChatSocketStatus): void;
}

const MAX_RETRIES = 5;
/** The server confirms the subscription with a `ready` frame; without it the
 * socket is only open at the transport level and must not be treated as live. */
const READY_TIMEOUT_MS = 8_000;

export function openChatSocket(
  matchId: string,
  handlers: ChatSocketHandlers,
): ChatConnection {
  let socket: WebSocket | null = null;
  let retries = 0;
  let closedByClient = false;
  let connecting = false;
  let readyTimer: ReturnType<typeof setTimeout> | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  const scheduleRetry = (): void => {
    if (closedByClient || retries >= MAX_RETRIES) return;
    retries += 1;
    retryTimer = setTimeout(() => void connect(), Math.min(5_000, 400 * 2 ** retries));
  };

  const connect = async (): Promise<void> => {
    if (closedByClient || connecting) return;
    connecting = true;
    handlers.onStatus("connecting");

    let token: string;
    try {
      token = await fetchChatToken(matchId);
    } catch {
      connecting = false;
      handlers.onStatus("closed");
      scheduleRetry();
      return;
    }

    if (closedByClient) {
      connecting = false;
      return;
    }

    const url = new URL("/api/chat", API_ORIGIN);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.searchParams.set("matchId", matchId);
    url.searchParams.set("token", token);

    const ws = new WebSocket(url.toString());
    socket = ws;
    connecting = false;

    ws.onopen = () => {
      // Stay in "connecting" until the server confirms the subscription.
      readyTimer = setTimeout(() => {
        try {
          ws.close();
        } catch {
          // Already closed.
        }
      }, READY_TIMEOUT_MS);
    };

    ws.onmessage = (event) => {
      let payload: ChatSocketEvent;
      try {
        payload = JSON.parse(String(event.data)) as ChatSocketEvent;
      } catch {
        // Ignore frames that are not ours.
        return;
      }

      if (payload.type === "ready") {
        if (readyTimer) clearTimeout(readyTimer);
        readyTimer = null;
        retries = 0;
        handlers.onStatus("open");
        return;
      }

      // A rejected handshake can be held open by an edge proxy; close it here
      // so the retry (with a fresh token) actually runs.
      if (
        payload.type === "error" &&
        (payload.code === "UNAUTHENTICATED" || payload.code === "FORBIDDEN")
      ) {
        try {
          ws.close();
        } catch {
          // Already closed.
        }
      }

      handlers.onEvent(payload);
    };

    ws.onerror = () => {
      ws.close();
    };

    ws.onclose = () => {
      if (readyTimer) clearTimeout(readyTimer);
      readyTimer = null;
      handlers.onStatus("closed");
      scheduleRetry();
    };
  };

  void connect();

  return {
    send(body) {
      if (!socket || socket.readyState !== WebSocket.OPEN) return false;
      socket.send(JSON.stringify({ type: "message", body }));
      return true;
    },
    close() {
      closedByClient = true;
      if (readyTimer) clearTimeout(readyTimer);
      if (retryTimer) clearTimeout(retryTimer);
      socket?.close();
    },
  };
}
