import type { FastifyPluginAsync } from "fastify";
import type { WebSocket } from "ws";
import { z } from "zod";
import {
  CHAT_HISTORY_LIMIT,
  sendMessageSchema,
  type ChatSocketEvent,
} from "@nestly/shared";
import { AppError } from "../../lib/errors";
import type { RealtimeBus } from "../../lib/realtime";
import { signChatToken, verifyChatToken } from "../../lib/session";
import type { ChatService } from "./service";

const matchParamsSchema = z.object({ id: z.string().uuid() }).strict();
const chatQuerySchema = z.object({ matchId: z.string().uuid() }).strict();
/** The socket query also carries the short-lived handshake token. */
const socketQuerySchema = z
  .object({ matchId: z.string().uuid(), token: z.string().min(1).optional() })
  .strip();
const historyQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(CHAT_HISTORY_LIMIT),
  })
  .strip();

/** Crude per-socket throttle: 10 messages per 5 seconds. */
const WS_BURST = 10;
const WS_WINDOW_MS = 5_000;
/** A single frame is a JSON envelope around one message; anything bigger is noise. */
const MAX_FRAME_BYTES = 8 * 1024;

export interface ChatRoutesOptions {
  service: ChatService;
  realtime: RealtimeBus;
  /** Signs the short-lived token the browser uses for the socket handshake. */
  chatTokenSecret: string;
}

export const chatRoutes: FastifyPluginAsync<ChatRoutesOptions> = async (
  app,
  options,
) => {
  const { service, realtime, chatTokenSecret } = options;

  app.get(
    "/matches/:id/messages",
    { preHandler: app.authenticate },
    async (request, reply): Promise<void> => {
      const params = matchParamsSchema.parse(request.params);
      const query = historyQuerySchema.parse(request.query);
      const history = await service.history(
        request.currentUser!.id,
        params.id,
        query.limit,
      );
      reply.code(200).send(history);
    },
  );

  app.post(
    "/matches/:id/messages",
    { preHandler: app.authenticate },
    async (request, reply): Promise<void> => {
      const params = matchParamsSchema.parse(request.params);
      const body = sendMessageSchema.parse(request.body);
      const message = await service.send(request.currentUser!.id, params.id, body.body);
      reply.code(201).send(message);
    },
  );

  app.post(
    "/matches/:id/read",
    { preHandler: app.authenticate },
    async (request, reply): Promise<void> => {
      const params = matchParamsSchema.parse(request.params);
      const result = await service.markRead(request.currentUser!.id, params.id);
      reply.code(200).send(result);
    },
  );

  app.get(
    "/notifications/summary",
    { preHandler: app.authenticate },
    async (request, reply): Promise<void> => {
      const summary = await service.notifications(request.currentUser!.id);
      reply.code(200).send(summary);
    },
  );

  /**
   * The web app runs on a different origin from the API, so the session cookie
   * (host-only on the web origin) is not sent with the cross-site WebSocket
   * handshake. The browser exchanges that cookie for a short-lived,
   * match-scoped token over the same-origin `/api` rewrite and passes it to the
   * socket instead.
   */
  app.get(
    "/chat/token",
    { preHandler: app.authenticate },
    async (request, reply): Promise<void> => {
      const query = chatQuerySchema.parse(request.query);
      await service.assertParticipant(query.matchId, request.currentUser!.id);
      const token = await signChatToken(
        request.currentUser!.id,
        query.matchId,
        chatTokenSecret,
      );
      reply.header("cache-control", "no-store");
      reply.code(200).send({ token });
    },
  );

  // ---- live chat ---------------------------------------------------------
  app.get("/chat", { websocket: true }, async (socket: WebSocket, request) => {
    function send(event: ChatSocketEvent): void {
      if (socket.readyState === 1) socket.send(JSON.stringify(event));
    }

    /**
     * Close a rejected socket. The close frame is sent first so the client can
     * read the reason, then the TCP connection is forced shut shortly after:
     * proxies in front of the API do not always forward the close frame, which
     * would otherwise leave the browser socket hanging open.
     */
    function reject(code: number, reason: string, event?: ChatSocketEvent): void {
      if (event) send(event);
      socket.close(code, reason);
      const timer = setTimeout(() => {
        try {
          socket.terminate();
        } catch {
          // Already gone.
        }
      }, 1_000);
      timer.unref?.();
    }

    // Frames can arrive while the session and membership checks below are still
    // awaiting, so the listener is attached straight away and anything that
    // lands early is queued until the pipeline is ready instead of dropped.
    const EARLY_FRAME_LIMIT = 32;
    const queued: string[] = [];
    let closed = false;
    let unsubscribe: (() => void) | null = null;
    let handleFrame: ((raw: string) => void) | null = null;

    socket.on("message", (raw) => {
      const text = String(raw);
      if (text.length > MAX_FRAME_BYTES) {
        send({
          type: "error",
          code: "VALIDATION_ERROR",
          message: "That message is too long.",
        });
        return;
      }
      if (handleFrame) {
        handleFrame(text);
      } else if (!closed && queued.length < EARLY_FRAME_LIMIT) {
        queued.push(text);
      }
    });

    socket.on("close", () => {
      closed = true;
      queued.length = 0;
      if (unsubscribe) void unsubscribe();
    });

    socket.on("error", () => {
      closed = true;
      if (unsubscribe) void unsubscribe();
    });

    const parsedQuery = socketQuerySchema.safeParse(request.query);
    if (!parsedQuery.success) {
      reject(1008, "matchId is required", {
        type: "error",
        code: "VALIDATION_ERROR",
        message: "This chat link is invalid.",
      });
      return;
    }
    const { matchId, token: tokenParam } = parsedQuery.data;

    // Prefer the short-lived token: it works cross-origin, where the session
    // cookie is not sent. The cookie stays as a same-origin fallback.
    let userId: string | null = null;
    if (tokenParam) {
      const claims = await verifyChatToken(tokenParam, chatTokenSecret);
      if (!claims || claims.matchId !== matchId) {
        reject(1008, "unauthenticated", {
          type: "error",
          code: "UNAUTHENTICATED",
          message: "Sign in again to open this chat.",
        });
        return;
      }
      userId = claims.userId;
    } else {
      const user = await app.getSessionUser(request);
      if (user) userId = user.id;
    }

    if (!userId) {
      reject(1008, "unauthenticated", {
        type: "error",
        code: "UNAUTHENTICATED",
        message: "Sign in again to open this chat.",
      });
      return;
    }

    try {
      await service.assertParticipant(matchId, userId);
    } catch {
      // Non-participants get 403 on HTTP and a policy-violation close here.
      reject(1008, "forbidden", {
        type: "error",
        code: "FORBIDDEN",
        message: "You are not part of this conversation.",
      });
      return;
    }

    try {
      unsubscribe = await realtime.subscribe(matchId, (event) => {
        send(event);
      });
    } catch {
      send({
        type: "error",
        code: "REALTIME_UNAVAILABLE",
        message: "Live chat is unavailable right now.",
      });
      socket.close(1011, "realtime unavailable");
      return;
    }

    // The socket went away while we were subscribing: drop the subscription.
    if (closed) {
      void unsubscribe();
      return;
    }

    // The client treats this as the proof that the subscription is armed, so a
    // socket that is held open by an edge proxy without a working handler is
    // closed and retried instead of looking connected.
    send({ type: "ready" });

    // `onFrame` is hoisted, so it reads this snapshot instead of the narrowed
    // `userId` binding.
    const frameUserId = userId;
    let windowStart = Date.now();
    let windowCount = 0;

    function onFrame(raw: string): void {
      void (async () => {
        const now = Date.now();
        if (now - windowStart > WS_WINDOW_MS) {
          windowStart = now;
          windowCount = 0;
        }
        windowCount += 1;
        if (windowCount > WS_BURST) {
          send({
            type: "error",
            code: "RATE_LIMITED",
            message: "Slow down a moment.",
          });
          return;
        }

        let payload: unknown;
        try {
          payload = JSON.parse(raw);
        } catch {
          return;
        }
        if (
          typeof payload !== "object" ||
          payload === null ||
          (payload as { type?: string }).type !== "message"
        ) {
          return;
        }

        // The frame carries `type`; only the body is part of the message schema.
        const parsed = sendMessageSchema.safeParse({
          body: (payload as { body?: unknown }).body,
        });
        if (!parsed.success) {
          send({
            type: "error",
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid message",
          });
          return;
        }

        try {
          const message = await service.send(frameUserId, matchId, parsed.data.body);
          // Echo the stored message straight back: the sender renders it even
          // when the Redis broadcast failed, and the client de-duplicates by id
          // when the broadcast does arrive.
          send({ type: "message", message });
        } catch (error) {
          send({
            type: "error",
            code: error instanceof AppError ? error.code : "INTERNAL_ERROR",
            message:
              error instanceof Error ? error.message : "Could not send that message",
          });
        }
      })();
    }

    // Arm the real handler, then replay anything that arrived before it.
    handleFrame = onFrame;
    for (const frame of queued.splice(0)) onFrame(frame);
  });

};
