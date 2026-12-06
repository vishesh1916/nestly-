import { beforeEach, describe, expect, it } from "vitest";
import { AppError } from "../../lib/errors";
import { verifyDevSession } from "../../lib/session";
import { DevOtpProvider } from "./providers";
import { createAuthService, type AuthService } from "./service";
import type { UserRecord, UserRepository } from "./types";

const SECRET = "test-secret-that-is-long-enough";

function createFakeRepo(): UserRepository & { users: UserRecord[] } {
  const users: UserRecord[] = [];
  let counter = 0;

  return {
    users,
    async findByEmail(email) {
      return users.find((user) => user.email === email) ?? null;
    },
    async findById(id) {
      return users.find((user) => user.id === id) ?? null;
    },
    async createWithEmail({ email, displayName }) {
      counter += 1;
      const user: UserRecord = {
        id: `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`,
        email,
        displayName,
        bio: null,
        avatarUrl: null,
        location: null,
        verificationStatus: "UNVERIFIED",
        isAdmin: false,
        isPaused: false,
        createdAt: new Date(),
      };
      users.push(user);
      return user;
    },
    async hasCompatibilityProfile() {
      return false;
    },
    async markEmailVerified(userId) {
      const user = users.find((candidate) => candidate.id === userId);
      if (user) user.verificationStatus = "EMAIL_VERIFIED";
    },
  };
}

describe("auth service (OTP only)", () => {
  let repo: ReturnType<typeof createFakeRepo>;
  let devProvider: DevOtpProvider;
  let service: AuthService;
  let now: number;

  async function signIn(email: string): Promise<ReturnType<AuthService["verifyOtp"]>> {
    const { devCode } = await service.requestOtp(email);
    return service.verifyOtp(email, devCode!);
  }

  beforeEach(() => {
    now = Date.now();
    repo = createFakeRepo();
    devProvider = new DevOtpProvider({ log: () => undefined, now: () => now });
    service = createAuthService({
      repo,
      provider: null,
      devProvider,
      devSessionSecret: SECRET,
    });
  });

  it("creates a user on first sign-in and returns a verifiable dev session", async () => {
    const { devCode } = await service.requestOtp("asha@example.com");
    expect(devCode).toMatch(/^\d{6}$/);

    const session = await service.verifyOtp("asha@example.com", devCode!);
    expect(session.user.email).toBe("asha@example.com");
    expect(session.user.displayName).toBe("Asha");
    expect(session.user.verificationStatus).toBe("EMAIL_VERIFIED");
    expect(session.cookie.kind).toBe("dev");
    expect(await verifyDevSession(session.cookie.token, SECRET)).toBe(session.user.id);
  });

  it("issues the API's own signed session after a Supabase OTP", async () => {
    // The provider proves the email; the cookie must then be locally
    // verifiable, so later requests need neither Supabase nor a user lookup to
    // establish who is signed in.
    const provider = {
      kind: "supabase" as const,
      send: async () => undefined,
      verify: async () => ({ accessToken: "supabase-access-token" }),
    };
    const supabaseAuth = createAuthService({
      repo,
      provider,
      devProvider: null,
      devSessionSecret: SECRET,
    });

    const session = await supabaseAuth.verifyOtp("supa@example.com", "123456");
    expect(session.cookie.kind).toBe("dev");
    expect(await verifyDevSession(session.cookie.token, SECRET)).toBe(session.user.id);
    expect(session.cookie.token).not.toContain("supabase-access-token");
  });

  it("derives a readable display name from the email", async () => {
    await signIn("rahul.sharma99@example.com");
    expect(repo.users[0]?.displayName).toBe("Rahul Sharma");
  });

  it("rejects a wrong code and an expired code", async () => {
    await service.requestOtp("asha@example.com");
    await expect(service.verifyOtp("asha@example.com", "000000")).rejects.toBeInstanceOf(
      AppError,
    );

    const { devCode } = await service.requestOtp("asha@example.com");
    now += 11 * 60 * 1000;
    await expect(service.verifyOtp("asha@example.com", devCode!)).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  it("requires a code to be requested first", async () => {
    await expect(service.verifyOtp("nobody@example.com", "123456")).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });

  it("reuses the existing user on repeat sign-in", async () => {
    await signIn("asha@example.com");
    await signIn("asha@example.com");
    expect(repo.users).toHaveLength(1);
  });

  it("reports sign-in unavailable when no provider is configured", async () => {
    const offline = createAuthService({
      repo,
      provider: null,
      devProvider: null,
      devSessionSecret: SECRET,
    });
    await expect(offline.requestOtp("asha@example.com")).rejects.toMatchObject({
      statusCode: 503,
    });
  });

  it("never hands a one-time code back to production callers", async () => {
    // Production builds pass devProvider: null (see buildApp + env validation),
    // so the code-echoing provider cannot exist there.
    const production = createAuthService({
      repo,
      provider: null,
      devProvider: null,
      devSessionSecret: SECRET,
    });
    await expect(production.requestOtp("asha@example.com")).rejects.toBeInstanceOf(AppError);
  });
});
