import type { FastifyPluginAsync } from "fastify";
import { googleCredentialSchema, otpSendSchema, otpVerifySchema } from "@nestly/shared";
import { generateCsrfToken, setCsrfCookie } from "../../lib/csrf";
import { errors } from "../../lib/errors";
import { toSessionUser } from "../../lib/serializers";
import {
  clearSessionCookie,
  setSessionCookie,
  type SessionCookie,
} from "../../lib/session";
import type { SessionResult } from "./types";
import type { AuthService } from "./service";
import type { GoogleTokenVerifier } from "../../lib/google";

export interface AuthRoutesOptions {
  service: AuthService;
  authRateLimit: { max: number; timeWindow: string };
  cookie: { secure: boolean; cookieName: string; csrfCookieName: string };
  /** Null when GOOGLE_CLIENT_ID is unset: the route then answers 503. */
  google: GoogleTokenVerifier | null;
}

export const authRoutes: FastifyPluginAsync<AuthRoutesOptions> = async (
  app,
  options,
) => {
  const { service, cookie } = options;
  const authRouteConfig = {
    config: { rateLimit: options.authRateLimit },
  };

  function payloadFor(result: SessionResult): {
    user: ReturnType<typeof toSessionUser>;
    csrfToken: string;
    profileComplete: boolean;
  } {
    const csrfToken = generateCsrfToken();
    return {
      user: toSessionUser(result.user),
      csrfToken,
      profileComplete: result.profileComplete,
    };
  }

  /** Writes the session + double-submit CSRF cookies for a signed-in member. */
  function applySession(
    reply: Parameters<typeof setSessionCookie>[0],
    result: SessionResult,
    payload: { csrfToken: string },
  ): void {
    const sessionCookie: SessionCookie = result.cookie;
    setSessionCookie(reply, sessionCookie, {
      secure: cookie.secure,
      cookieName: cookie.cookieName,
    });
    setCsrfCookie(reply, payload.csrfToken, {
      secure: cookie.secure,
      maxAgeSeconds: 7 * 24 * 60 * 60,
      cookieName: cookie.csrfCookieName,
    });
  }

  app.post("/otp/send", authRouteConfig, async (request, reply): Promise<void> => {
    const body = otpSendSchema.parse(request.body);
    const result = await service.requestOtp(body.email);
    reply.code(200).send({
      sent: true,
      // Only ever present in local dev (the dev OTP provider echoes it).
      ...(result.devCode ? { devCode: result.devCode } : {}),
    });
  });

  app.post(
    "/otp/verify",
    authRouteConfig,
    async (request, reply): Promise<void> => {
      const body = otpVerifySchema.parse(request.body);
      const result = await service.verifyOtp(body.email, body.token);
      const payload = payloadFor(result);
      applySession(reply, result, payload);
      reply.code(200).send(payload);
    },
  );

  /**
   * Google sign-in. The browser sends the ID token issued by Google Identity
   * Services; the API verifies the signature, issuer and audience before it
   * creates (or reuses) the account and issues the same httpOnly cookie the
   * email flow uses. No Google access token is stored.
   */
  app.post(
    "/google",
    authRouteConfig,
    async (request, reply): Promise<void> => {
      if (!options.google) {
        throw errors.authUnavailable("Google sign-in is not configured on this server");
      }
      const body = googleCredentialSchema.parse(request.body);
      const identity = await options.google.verify(body.credential);
      const result = await service.signInWithGoogle(identity);
      const payload = payloadFor(result);
      applySession(reply, result, payload);
      reply.code(200).send(payload);
    },
  );

  app.get(
    "/me",
    { preHandler: app.authenticate },
    async (request, reply): Promise<void> => {
      const user = request.currentUser!;
      const profileComplete =
        user.profileComplete ?? (await service.profileComplete(user.id));
      reply.header("cache-control", "no-store");
      reply.code(200).send({ user: toSessionUser(user), profileComplete });
    },
  );

  app.post(
    "/logout",
    { preHandler: app.authenticate },
    async (_request, reply): Promise<void> => {
      clearSessionCookie(reply, {
        secure: cookie.secure,
        cookieName: cookie.cookieName,
      });
      reply.clearCookie(cookie.csrfCookieName, { path: "/" });
      reply.code(204).send();
    },
  );
};
