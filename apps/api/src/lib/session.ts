import { createHmac } from "node:crypto";
import { jwtVerify, SignJWT } from "jose";
import type { FastifyReply } from "fastify";

export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const SUPABASE_SESSION_TTL_SECONDS = 60 * 60; // Supabase access tokens last 1h
const ISSUER = "nestly-api";

export type SessionCookie =
  | { kind: "dev"; token: string }
  | { kind: "sb"; token: string };

/** A session token must never be accepted as any other kind of token. */
const SESSION_SCOPE = "session";

/** Signs a local (dev / demo-mode) session. */
export async function signDevSession(
  userId: string,
  secret: string,
  ttlSeconds = SESSION_TTL_SECONDS,
): Promise<string> {
  return new SignJWT({ scope: SESSION_SCOPE })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + ttlSeconds)
    .sign(new TextEncoder().encode(secret));
}

/** Returns the user id when the token is valid, otherwise null. */
export async function verifyDevSession(
  token: string,
  secret: string,
): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), {
      issuer: ISSUER,
    });
    if (typeof payload.sub !== "string") return null;
    // Tokens minted before the scope claim existed have no scope; anything that
    // declares a non-session scope (a chat token) is rejected here.
    if (payload.scope !== undefined && payload.scope !== SESSION_SCOPE) return null;
    return payload.sub;
  } catch {
    return null;
  }
}

export interface ChatTokenClaims {
  userId: string;
  matchId: string;
}

/**
 * The chat token is signed with a key derived from the session secret, not the
 * session secret itself. Even if the scope check were removed, a chat token
 * could never verify as a session (or vice versa): the signing keys differ.
 */
function chatTokenKey(secret: string): Uint8Array {
  return new Uint8Array(
    createHmac("sha256", secret).update("nestly/chat-token/v1").digest(),
  );
}

/**
 * Short-lived token for the WebSocket handshake. The session cookie lives on
 * the web origin and is not sent with a cross-site socket, so the browser
 * exchanges it for this token over the same-origin `/api` rewrite.
 */
export async function signChatToken(
  userId: string,
  matchId: string,
  secret: string,
  ttlSeconds = 120,
): Promise<string> {
  return new SignJWT({ matchId, scope: "chat" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + ttlSeconds)
    .sign(chatTokenKey(secret));
}

export async function verifyChatToken(
  token: string,
  secret: string,
): Promise<ChatTokenClaims | null> {
  try {
    const { payload } = await jwtVerify(token, chatTokenKey(secret), {
      issuer: ISSUER,
    });
    if (
      payload.scope !== "chat" ||
      typeof payload.sub !== "string" ||
      typeof payload.matchId !== "string"
    ) {
      return null;
    }
    return { userId: payload.sub, matchId: payload.matchId };
  } catch {
    return null;
  }
}

export function encodeSessionCookieValue(cookie: SessionCookie): string {
  return `v1.${cookie.kind}.${cookie.token}`;
}

export function decodeSessionCookieValue(
  value: string | undefined,
): SessionCookie | null {
  if (!value) return null;
  const [version, kind, ...rest] = value.split(".");
  if (version !== "v1" || (kind !== "dev" && kind !== "sb")) return null;
  const token = rest.join(".");
  if (!token) return null;
  return { kind, token };
}

export function sessionTtlFor(cookie: SessionCookie): number {
  return cookie.kind === "sb" ? SUPABASE_SESSION_TTL_SECONDS : SESSION_TTL_SECONDS;
}

interface CookieOptions {
  secure: boolean;
  cookieName: string;
}

export function setSessionCookie(
  reply: FastifyReply,
  cookie: SessionCookie,
  options: CookieOptions,
): void {
  reply.setCookie(options.cookieName, encodeSessionCookieValue(cookie), {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: options.secure,
    maxAge: sessionTtlFor(cookie),
  });
}

export function clearSessionCookie(reply: FastifyReply, options: CookieOptions): void {
  reply.clearCookie(options.cookieName, { path: "/" });
}
