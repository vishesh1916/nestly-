import { randomBytes, timingSafeEqual } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "@nestly/shared";
import { errors } from "./errors";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function generateCsrfToken(): string {
  return randomBytes(32).toString("hex");
}

/** Constant-time comparison of two hex tokens. */
export function csrfTokensMatch(
  cookieValue: string | undefined,
  headerValue: string | undefined,
): boolean {
  if (!cookieValue || !headerValue) return false;
  const a = Buffer.from(cookieValue);
  const b = Buffer.from(headerValue);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Double-submit CSRF check: the token in the readable cookie must equal the
 * token sent in the `x-csrf-token` header. Auth endpoints are exempt because
 * they create the session in the first place.
 */
export function assertCsrf(request: FastifyRequest): void {
  if (!MUTATING_METHODS.has(request.method)) return;
  if (!request.url.startsWith("/api")) return;
  // Sign-in endpoints create the session, so there is no token to compare yet.
  if (request.url.startsWith("/api/auth/otp/")) return;
  if (request.url.startsWith("/api/auth/dev/")) return;
  if (request.url.startsWith("/api/auth/google")) return;

  const cookieValue = request.cookies[CSRF_COOKIE_NAME];
  const headerValue = request.headers[CSRF_HEADER_NAME];
  const header = Array.isArray(headerValue) ? headerValue[0] : headerValue;

  if (!csrfTokensMatch(cookieValue, header)) {
    throw errors.csrf();
  }
}

/**
 * Defence in depth: browsers always send Origin on cross-site mutating
 * requests, so a foreign Origin means the request is not from our app.
 */
export function assertSameOrigin(request: FastifyRequest, webOrigin: string): void {
  if (!MUTATING_METHODS.has(request.method)) return;
  const origin = request.headers.origin;
  if (!origin) return; // same-origin fetch from a browser-less client
  if (new URL(origin).origin !== new URL(webOrigin).origin) {
    throw errors.csrf("Request origin is not allowed");
  }
}

export function setCsrfCookie(
  reply: FastifyReply,
  token: string,
  options: { secure: boolean; maxAgeSeconds: number; cookieName?: string },
): void {
  reply.setCookie(options.cookieName ?? CSRF_COOKIE_NAME, token, {
    path: "/",
    httpOnly: false, // must be readable by the web client to echo it back
    sameSite: "lax",
    secure: options.secure,
    maxAge: options.maxAgeSeconds,
  });
}
