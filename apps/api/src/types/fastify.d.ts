import type { UserRecord } from "../modules/auth/types";

declare module "fastify" {
  interface FastifyRequest {
    currentUser: UserRecord | null;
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
