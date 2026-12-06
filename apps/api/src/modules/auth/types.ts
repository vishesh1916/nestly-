import type { GeoPoint, VerificationStatus } from "@nestly/shared";

/** Row shape returned by the user repository. */
export interface UserRecord {
  id: string;
  email: string | null;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  location: GeoPoint | null;
  verificationStatus: VerificationStatus;
  isAdmin: boolean;
  isPaused: boolean;
  createdAt: Date;
  /** Present when the row was loaded by id (joined with the compatibility profile). */
  profileComplete?: boolean;
}

export interface CreateUserInput {
  email: string;
  displayName: string;
}

export interface UserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  createWithEmail(input: CreateUserInput): Promise<UserRecord>;
  hasCompatibilityProfile(userId: string): Promise<boolean>;
  markEmailVerified(userId: string): Promise<void>;
}

export interface OtpProvider {
  readonly kind: "supabase" | "dev";
  send(email: string): Promise<void>;
  verify(email: string, token: string): Promise<{ accessToken?: string }>;
  /** Dev provider only: the last code issued for an address (dev echo). */
  peek?(email: string): string | null;
}

/** A verified Google account (see apps/api/src/lib/google.ts). */
export interface GoogleIdentity {
  email: string;
  name: string | null;
}

export interface SessionResult {
  user: UserRecord;
  cookie: { kind: "dev" | "sb"; token: string };
  profileComplete: boolean;
}
