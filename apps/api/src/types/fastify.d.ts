import type { UserRecord } from "../modules/auth/types";

declare module "fastify" {
  interface FastifyRequest {
    /** Full row, loaded only by routes that need more than the id. */
    currentUser: UserRecord | null;
    /** The id named by the verified session cookie (no database read). */
    userId: string | null;
  }

  interface FastifyInstance {
    /** preHandler: resolves the session cookie or replies 401. */
    authenticate: (request: import("fastify").FastifyRequest) => Promise<void>;
    /** preHandler: `authenticate` plus an isAdmin check. */
    requireAdmin: (request: import("fastify").FastifyRequest) => Promise<void>;
    /** Resolves the session cookie without replying (used by the chat socket). */
    getSessionUser: (
      request: import("fastify").FastifyRequest,
    ) => Promise<UserRecord | null>;
  }
}
