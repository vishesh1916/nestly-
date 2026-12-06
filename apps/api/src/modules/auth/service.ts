import { APP_NAME } from "@nestly/shared";
import { errors } from "../../lib/errors";
import { signDevSession } from "../../lib/session";
import type {
  GoogleIdentity,
  OtpProvider,
  SessionResult,
  UserRecord,
  UserRepository,
} from "./types";

export interface AuthServiceDeps {
  repo: UserRepository;
  /** Supabase provider when configured; otherwise null. */
  provider: OtpProvider | null;
  /** Always present; used for local dev + demo login. */
  devProvider: OtpProvider | null;
  devSessionSecret: string;
  now?: () => Date;
}

export interface AuthService {
  requestOtp(email: string): Promise<{ sent: true; devCode?: string }>;
  verifyOtp(email: string, token: string): Promise<SessionResult>;
  resolveFromSupabaseEmail(email: string | null): Promise<UserRecord>;
  buildDevSession(user: UserRecord): Promise<SessionResult>;
  /** Sign in with an already-verified Google identity (verified by JWKS). */
  signInWithGoogle(identity: GoogleIdentity): Promise<SessionResult>;
  /** Whether the member has saved the compatibility profile. */
  profileComplete(userId: string): Promise<boolean>;
  /** Loads the signed-in member and their profile status for `/auth/me`. */
  me(userId: string): Promise<{ user: UserRecord; profileComplete: boolean }>;
}

function displayNameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "neighbour";
  const cleaned = local.replace(/[._-]+/g, " ").replace(/\d+/g, "").trim();
  const name = cleaned.length > 0 ? cleaned : local;
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 3)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ")
    .slice(0, 40) || `${APP_NAME} member`;
}

function displayNameFromGoogle(name: string | null, email: string): string {
  const cleaned = (name ?? "").replace(/\s+/g, " ").trim();
  if (cleaned.length >= 2) return cleaned.slice(0, 40);
  return displayNameFromEmail(email);
}

export function createAuthService(deps: AuthServiceDeps): AuthService {
  const { repo } = deps;

  const activeProvider = (): OtpProvider => {
    if (deps.provider) return deps.provider;
    if (deps.devProvider) return deps.devProvider;
    throw errors.authUnavailable();
  };

  async function findOrCreateUser(email: string): Promise<UserRecord> {
    const existing = await repo.findByEmail(email);
    if (existing) return existing;
    return repo.createWithEmail({
      email,
      displayName: displayNameFromEmail(email),
    });
  }

  async function sessionFor(user: UserRecord): Promise<SessionResult> {
    const token = await signDevSession(user.id, deps.devSessionSecret);
    const profileComplete = await repo.hasCompatibilityProfile(user.id);
    return { user, cookie: { kind: "dev", token }, profileComplete };
  }

  return {
    async requestOtp(email) {
      const provider = activeProvider();
      await provider.send(email);
      if (provider.kind === "dev") {
        const devCode = provider.peek?.(email) ?? undefined;
        return devCode ? { sent: true, devCode } : { sent: true };
      }
      return { sent: true };
    },

    async verifyOtp(email, token) {
      const provider = activeProvider();
      await provider.verify(email, token);
      let user = await findOrCreateUser(email);
      if (user.verificationStatus === "UNVERIFIED") {
        // Proving control of the inbox upgrades the account to EMAIL_VERIFIED.
        await repo.markEmailVerified(user.id);
        user = { ...user, verificationStatus: "EMAIL_VERIFIED" };
      }

      // Always mint the API's own signed session, whichever provider proved
      // the email. Later requests then need no Supabase call and no user
      // lookup just to learn who is signed in.
      return sessionFor(user);
    },

    async signInWithGoogle(identity) {
      let user = await repo.findByEmail(identity.email);
      if (!user) {
        user = await repo.createWithEmail({
          email: identity.email,
          displayName: displayNameFromGoogle(identity.name, identity.email),
        });
      }
      if (user.verificationStatus === "UNVERIFIED") {
        // Google only returns the address after it has verified it.
        await repo.markEmailVerified(user.id);
        user = { ...user, verificationStatus: "EMAIL_VERIFIED" };
      }
      return sessionFor(user);
    },

    async resolveFromSupabaseEmail(email) {
      if (!email) throw errors.unauthenticated("Your session is missing an email");
      return findOrCreateUser(email);
    },

    buildDevSession: sessionFor,

    profileComplete(userId) {
      return repo.hasCompatibilityProfile(userId);
    },

    async me(userId) {
      const user = await repo.findById(userId);
      if (!user) throw errors.unauthenticated();
      const profileComplete =
        user.profileComplete ?? (await repo.hasCompatibilityProfile(userId));
      return { user, profileComplete };
    },
  };
}
