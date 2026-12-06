import type { SessionUser } from "@nestly/shared";
import type { UserRecord } from "../modules/auth/types";

export function toSessionUser(user: UserRecord): SessionUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    location: user.location,
    verificationStatus: user.verificationStatus,
    isAdmin: user.isAdmin,
    isPaused: user.isPaused,
    createdAt: user.createdAt.toISOString(),
  };
}
