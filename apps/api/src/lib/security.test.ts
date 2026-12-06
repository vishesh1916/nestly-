import { describe, expect, it } from "vitest";
import { csrfTokensMatch, generateCsrfToken } from "./csrf";
import {
  decodeSessionCookieValue,
  encodeSessionCookieValue,
  signChatToken,
  signDevSession,
  verifyChatToken,
  verifyDevSession,
} from "./session";

describe("csrf", () => {
  it("generates unique 64-char hex tokens", () => {
    const a = generateCsrfToken();
    const b = generateCsrfToken();
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toBe(b);
  });

  it("only matches identical tokens", () => {
    const token = generateCsrfToken();
    expect(csrfTokensMatch(token, token)).toBe(true);
    expect(csrfTokensMatch(token, generateCsrfToken())).toBe(false);
    expect(csrfTokensMatch(undefined, token)).toBe(false);
    expect(csrfTokensMatch(token, undefined)).toBe(false);
    expect(csrfTokensMatch(token, token.slice(0, -1))).toBe(false);
  });
});

describe("session cookie", () => {
  it("round-trips the cookie envelope", () => {
    const value = encodeSessionCookieValue({ kind: "dev", token: "abc.def" });
    expect(value).toBe("v1.dev.abc.def");
    expect(decodeSessionCookieValue(value)).toEqual({ kind: "dev", token: "abc.def" });
  });

  it("rejects malformed cookies", () => {
    expect(decodeSessionCookieValue(undefined)).toBeNull();
    expect(decodeSessionCookieValue("")).toBeNull();
    expect(decodeSessionCookieValue("v2.dev.token")).toBeNull();
    expect(decodeSessionCookieValue("v1.other.token")).toBeNull();
    expect(decodeSessionCookieValue("v1.dev.")).toBeNull();
  });

  it("signs and verifies a dev session", async () => {
    const secret = "unit-test-secret-value";
    const token = await signDevSession("user-1", secret);
    expect(await verifyDevSession(token, secret)).toBe("user-1");
    expect(await verifyDevSession(token, "another-secret")).toBeNull();
  });

  it("rejects expired dev sessions", async () => {
    const secret = "unit-test-secret-value";
    const token = await signDevSession("user-1", secret, -10);
    expect(await verifyDevSession(token, secret)).toBeNull();
  });

  it("cannot replay a chat token as a login session", async () => {
    const secret = "unit-test-secret-value";
    const chatToken = await signChatToken("user-1", "match-1", secret);
    expect(await verifyDevSession(chatToken, secret)).toBeNull();
    expect(await verifyDevSession(`v1.dev.${chatToken}`, secret)).toBeNull();
  });

  it("does not accept a login session as a chat token", async () => {
    const secret = "unit-test-secret-value";
    const session = await signDevSession("user-1", secret);
    expect(await verifyChatToken(session, secret)).toBeNull();
  });
});
