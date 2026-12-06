import type { FastifyInstance, FastifyRequest } from "fastify";
import { errors } from "../lib/errors";
import { decodeSessionCookieValue, verifyDevSession } from "../lib/session";
import type { UserRecord, UserRepository } from "../modules/auth/types";

export interface AuthPluginOptions {
  repo: UserRepository;
  devSessionSecret: string;
  cookieName: string;
  /** Verifies a Supabase access token and returns the account email. */
  verifySupabaseToken: ((accessToken: string) => Promise<string | null>) | null;
}

async function resolveSessionUser(
  request: FastifyRequest,
  options: AuthPluginOptions,
): Promise<UserRecord | null> {
  const cookie = decodeSessionCookieValue(request.cookies[options.cookieName]);
  if (!cookie) return null;

  if (cookie.kind === "dev") {
    const userId = await verifyDevSession(cookie.token, options.devSessionSecret);
    if (!userId) return null;
    return options.repo.findById(userId);
  }

  if (!options.verifySupabaseToken) return null;
  const email = await options.verifySupabaseToken(cookie.token);
  if (!email) return null;
  return options.repo.findByEmail(email);
}

export function registerAuthPlugin(
  app: FastifyInstance,
  options: AuthPluginOptions,
): void {
  app.decorateRequest("currentUser", null);

  // Needed by the WebSocket route, which has no preHandler chain.
  app.decorate("getSessionUser", async (request: FastifyRequest): Promise<UserRecord | null> =>
    resolveSessionUser(request, options),
  );

  app.decorate("authenticate", async (request: FastifyRequest): Promise<void> => {
    const user = await resolveSessionUser(request, options);
    if (!user) throw errors.unauthenticated();
    request.currentUser = user;
  });

  app.decorate("requireAdmin", async (request: FastifyRequest): Promise<void> => {
    const user = await resolveSessionUser(request, options);
    if (!user) throw errors.unauthenticated();
    if (!user.isAdmin) throw errors.forbidden("Admin access only");
    request.currentUser = user;
  });
}
