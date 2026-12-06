import type {
  ChatHistoryResponse,
  ChatMessage,
  ChatSocketEvent,
} from "@nestly/shared";
import { apiFetch } from "./api";

/**
 * Next.js rewrites do not proxy WebSocket upgrades, so the socket connects to
 * the API origin directly. Cookies ignore ports, so the SameSite=Lax session
 * cookie is still sent with the handshake.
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

export function openChatSocket(
  matchId: string,
  handlers: ChatSocketHandlers,
): ChatConnection {
  let socket: WebSocket | null = null;
  let retries = 0;
  let closedByClient = false;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  const connect = (): void => {
    if (closedByClient) return;
    handlers.onStatus("connecting");

    const url = new URL("/api/chat", API_ORIGIN);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.searchParams.set("matchId", matchId);

    const ws = new WebSocket(url.toString());
    socket = ws;

    ws.onopen = () => {
      retries = 0;
      handlers.onStatus("open");
    };

    ws.onmessage = (event) => {
      try {
        handlers.onEvent(JSON.parse(String(event.data)) as ChatSocketEvent);
      } catch {
        // Ignore frames that are not ours.
      }
    };

    ws.onerror = () => {
      ws.close();
    };

    ws.onclose = () => {
      handlers.onStatus("closed");
      if (closedByClient || retries >= MAX_RETRIES) return;
      retries += 1;
      retryTimer = setTimeout(connect, Math.min(5_000, 400 * 2 ** retries));
    };
  };

  connect();

  return {
    send(body) {
      if (!socket || socket.readyState !== WebSocket.OPEN) return false;
      socket.send(JSON.stringify({ type: "message", body }));
      return true;
    },
    close() {
      closedByClient = true;
      if (retryTimer) clearTimeout(retryTimer);
      socket?.close();
    },
  };
}
