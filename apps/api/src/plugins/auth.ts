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

/**
 * Verifies the httpOnly session cookie and returns the user id it names.
 *
 * A `dev` (locally issued) cookie is a signed JWT: verifying it is pure CPU, so
 * an ordinary API request costs no database round trip before its handler. The
 * user id is only trusted because the signature is valid; the user row is
 * loaded later, and only by the routes that actually need it.
 *
 * `sb` cookies are legacy sessions minted before the API issued its own token.
 * They still verify against Supabase and map by email, so existing sign-ins
 * keep working until they expire.
 */
async function resolveSessionUserId(
  request: FastifyRequest,
  options: AuthPluginOptions,
): Promise<string | null> {
  const cookie = decodeSessionCookieValue(request.cookies[options.cookieName]);
  if (!cookie) return null;

  if (cookie.kind === "dev") {
    return verifyDevSession(cookie.token, options.devSessionSecret);
  }

  if (!options.verifySupabaseToken) return null;
  const email = await options.verifySupabaseToken(cookie.token);
  if (!email) return null;
  const user = await options.repo.findByEmail(email);
  return user?.id ?? null;
}

export function registerAuthPlugin(
  app: FastifyInstance,
  options: AuthPluginOptions,
): void {
  app.decorateRequest("currentUser", null);
  app.decorateRequest("userId", null);

  // Needed by the WebSocket route, which has no preHandler chain. The socket
  // fallback still needs a full user for its response shape.
  app.decorate("getSessionUser", async (request: FastifyRequest): Promise<UserRecord | null> => {
    const userId = await resolveSessionUserId(request, options);
    return userId ? options.repo.findById(userId) : null;
  });

  app.decorate("authenticate", async (request: FastifyRequest): Promise<void> => {
    const userId = await resolveSessionUserId(request, options);
    if (!userId) throw errors.unauthenticated();
    request.userId = userId;
  });

  app.decorate("requireAdmin", async (request: FastifyRequest): Promise<void> => {
    const userId = await resolveSessionUserId(request, options);
    if (!userId) throw errors.unauthenticated();
    const user = await options.repo.findById(userId);
    if (!user) throw errors.unauthenticated();
    if (!user.isAdmin) throw errors.forbidden("Admin access only");
    request.userId = userId;
    request.currentUser = user;
  });
}
