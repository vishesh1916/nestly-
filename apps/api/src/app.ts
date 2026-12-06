import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import fastifyStatic from "@fastify/static";
import websocket from "@fastify/websocket";
import { API_ERROR_CODES, MAX_AVATAR_BYTES } from "@nestly/shared";
import Fastify, { type FastifyInstance } from "fastify";
import { ZodError } from "zod";
import { assertCsrf, assertSameOrigin } from "./lib/csrf";
import { createGoogleTokenVerifier } from "./lib/google";
import { normalizeMessageKey } from "./lib/crypto";
import { createRealtimeBus } from "./lib/realtime";
import { env } from "./lib/env";
import { AppError } from "./lib/errors";
import { registerAuthPlugin } from "./plugins/auth";
import { createSwipeCache } from "./lib/swipe-cache";
import { chatRoutes } from "./modules/chat/routes";
import { createChatRepository } from "./modules/chat/repository";
import { createChatService } from "./modules/chat/service";
import { discoveryRoutes } from "./modules/discovery/routes";
import { createDiscoveryRepository } from "./modules/discovery/repository";
import { createDiscoveryService } from "./modules/discovery/service";
import { matchRoutes } from "./modules/match/routes";
import { createMatchRepository } from "./modules/match/repository";
import { createMatchService } from "./modules/match/service";
import { moderationRoutes } from "./modules/moderation/routes";
import { createModerationRepository } from "./modules/moderation/repository";
import { createModerationService } from "./modules/moderation/service";
import { swipeRoutes } from "./modules/swipe/routes";
import { createSwipeRepository } from "./modules/swipe/repository";
import { createSwipeService } from "./modules/swipe/service";
import { authRoutes } from "./modules/auth/routes";
import { createSupabaseOtpProvider, DevOtpProvider } from "./modules/auth/providers";
import { createUserRepository } from "./modules/auth/repository";
import { createAuthService } from "./modules/auth/service";
import { profileRoutes } from "./modules/profile/routes";
import { createProfileRepository } from "./modules/profile/repository";
import { createProfileService } from "./modules/profile/service";
import {
  createLocalAvatarStorage,
  createSupabaseAvatarStorage,
} from "./modules/profile/storage";
import {
  createSupabaseAdminClient,
  createSupabaseAuthClient,
  createSupabaseTokenVerifier,
} from "./lib/supabase";

const uploadsDirectory = fileURLToPath(new URL("../var/uploads", import.meta.url));

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: env.isProduction ? "info" : "debug",
      transport: env.isProduction
        ? undefined
        : { target: "pino-pretty", options: { translateTime: "HH:MM:ss", ignore: "pid,hostname" } },
    },
    trustProxy: true,
    bodyLimit: 1024 * 1024,
  });

  await app.register(cookie);
  await app.register(cors, { origin: env.WEB_ORIGIN, credentials: true });
  await app.register(rateLimit, {
    max: env.RATE_LIMIT_PUBLIC_PER_MINUTE,
    timeWindow: "1 minute",
    errorResponseBuilder: () => ({
      error: {
        code: API_ERROR_CODES.RATE_LIMITED,
        message: "Too many requests. Please slow down and try again shortly.",
      },
    }),
  });
  await app.register(multipart, {
    limits: { fileSize: MAX_AVATAR_BYTES, files: 1 },
  });
  await app.register(websocket);

  if (!env.isProduction) {
    // Dev-only avatar fallback storage. Production uses Supabase Storage.
    await mkdir(uploadsDirectory, { recursive: true });
    await app.register(fastifyStatic, {
      root: uploadsDirectory,
      prefix: "/uploads/",
      decorateReply: false,
    });
  }

  // ---- services -----------------------------------------------------------
  const userRepo = createUserRepository();
  const supabaseAuthClient = createSupabaseAuthClient();
  const supabaseAdminClient = createSupabaseAdminClient();
  const supabaseOtpProvider = supabaseAuthClient
    ? createSupabaseOtpProvider(supabaseAuthClient)
    : null;
  // Never construct the local provider in production: env validation already
  // refuses to boot without Supabase, so a missing check here would silently
  // expose one-time codes in the API response.
  const devOtpProvider = env.isProduction ? null : new DevOtpProvider();

  if (!supabaseOtpProvider && devOtpProvider) {
    app.log.warn(
      "SUPABASE_URL/keys are not set: development OTP provider in use (codes are echoed to this log).",
    );
  }

  const authService = createAuthService({
    repo: userRepo,
    provider: supabaseOtpProvider,
    devProvider: devOtpProvider,
    devSessionSecret: env.DEV_SESSION_SECRET,
  });

  const avatarStorage =
    supabaseAdminClient && env.supabase
      ? createSupabaseAvatarStorage(supabaseAdminClient, env.supabase.avatarBucket)
      : createLocalAvatarStorage({
          directory: uploadsDirectory,
          publicBaseUrl: env.API_PUBLIC_URL,
        });

  const profileService = createProfileService({
    repo: createProfileRepository(),
    storage: avatarStorage,
  });

  const swipeCache = await createSwipeCache(env.REDIS_URL);
  if (swipeCache.kind === "memory") {
    app.log.warn(
      "Redis is not reachable: swipe sets and the daily counter are in-memory. Postgres remains the source of truth for matches.",
    );
  }

  const discoveryService = createDiscoveryService({
    repo: createDiscoveryRepository(),
  });
  const swipeService = createSwipeService({
    repo: createSwipeRepository(),
    cache: swipeCache,
  });
  const realtime = await createRealtimeBus(env.REDIS_URL, app.log);
  if (realtime.kind === "memory") {
    app.log.warn(
      "Redis Pub/Sub is not reachable: chat fan-out is process-local (fine for one API instance).",
    );
  } else if (realtime.isDegraded()) {
    app.log.warn(
      "Redis Pub/Sub is reconnecting: chat messages are saved and echoed to the sender, but other participants may not see them live until it recovers.",
    );
  }

  const messageKey = normalizeMessageKey(env.MESSAGE_ENCRYPTION_KEY, env.DEV_SESSION_SECRET, {
    production: env.isProduction,
  });
  if (!env.MESSAGE_ENCRYPTION_KEY) {
    app.log.warn(
      "MESSAGE_ENCRYPTION_KEY is not set: deriving a development key from DEV_SESSION_SECRET. Chat bodies are still AES-256-GCM at rest.",
    );
  }

  const chatService = createChatService({
    repo: createChatRepository(),
    realtime,
    key: messageKey,
  });
  const matchService = createMatchService({
    repo: createMatchRepository(),
    key: messageKey,
  });
  const moderationService = createModerationService({
    repo: createModerationRepository(),
  });

  registerAuthPlugin(app, {
    repo: userRepo,
    devSessionSecret: env.DEV_SESSION_SECRET,
    cookieName: env.SESSION_COOKIE_NAME,
    verifySupabaseToken: supabaseAuthClient
      ? createSupabaseTokenVerifier(supabaseAuthClient)
      : null,
  });

  const cookieSettings = {
    secure: env.isProduction,
    cookieName: env.SESSION_COOKIE_NAME,
    csrfCookieName: env.CSRF_COOKIE_NAME,
  };

  // ---- cross-cutting request guards --------------------------------------
  app.addHook("onRequest", async (request) => {
    assertSameOrigin(request, env.WEB_ORIGIN);
    assertCsrf(request);
  });

  // ---- error envelope -----------------------------------------------------
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      reply.code(error.statusCode).send({
        error: { code: error.code, message: error.message },
      });
      return;
    }
    if (error instanceof ZodError) {
      const first = error.issues[0];
      reply.code(400).send({
        error: {
          code: API_ERROR_CODES.VALIDATION_ERROR,
          message: first ? `${first.path.join(".") || "body"}: ${first.message}` : "Invalid request",
        },
      });
      return;
    }
    if (typeof error.statusCode === "number" && error.statusCode === 429) {
      reply.code(429).send({
        error: {
          code: API_ERROR_CODES.RATE_LIMITED,
          message: "Too many requests. Please slow down and try again shortly.",
        },
      });
      return;
    }
    if (typeof error.statusCode === "number" && error.statusCode < 500) {
      reply.code(error.statusCode).send({
        error: { code: API_ERROR_CODES.VALIDATION_ERROR, message: error.message },
      });
      return;
    }
    request.log.error({ err: error }, "unhandled error");
    reply.code(500).send({
      error: {
        code: API_ERROR_CODES.INTERNAL_ERROR,
        message: "Something went wrong. Please try again.",
      },
    });
  });

  app.setNotFoundHandler((_request, reply) => {
    reply.code(404).send({
      error: { code: API_ERROR_CODES.NOT_FOUND, message: "Not found" },
    });
  });

  // ---- routes -------------------------------------------------------------
  app.get("/healthz", async (_request, reply): Promise<void> => {
    reply.code(200).send({ status: "ok", uptime: Math.round(process.uptime()) });
  });

  await app.register(authRoutes, {
    prefix: "/api/auth",
    service: authService,
    cookie: cookieSettings,
    google: env.GOOGLE_CLIENT_ID ? createGoogleTokenVerifier(env.GOOGLE_CLIENT_ID) : null,
    authRateLimit: {
      max: env.RATE_LIMIT_AUTH_PER_MINUTE,
      timeWindow: "1 minute",
    },
  });

  await app.register(profileRoutes, {
    prefix: "/api/profile",
    service: profileService,
  });

  await app.register(discoveryRoutes, {
    prefix: "/api/discovery",
    service: discoveryService,
  });

  await app.register(swipeRoutes, { prefix: "/api", service: swipeService });
  await app.register(matchRoutes, { prefix: "/api", service: matchService });
  await app.register(moderationRoutes, {
    prefix: "/api",
    service: moderationService,
  });

  await app.register(chatRoutes, {
    prefix: "/api",
    service: chatService,
    realtime,
    chatTokenSecret: env.DEV_SESSION_SECRET,
  });

  return app;
}
