import type { GeoPoint } from "../schemas/common";
import type {
  CompatibilityProfileInput,
  profileBasicsSchema,
} from "../schemas/profile";
import type { z } from "zod";

export * from "./chat";
export * from "./discovery";

export type VerificationStatus = "UNVERIFIED" | "EMAIL_VERIFIED" | "ID_VERIFIED";

/** The authenticated user, as returned by GET /api/auth/me and GET /api/profile/me. */
export interface SessionUser {
  id: string;
  email: string | null;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  location: GeoPoint | null;
  verificationStatus: VerificationStatus;
  isAdmin: boolean;
  isPaused: boolean;
  createdAt: string;
}

/** JSON representation of a saved compatibility profile. */
export interface CompatibilityProfileDto {
  budgetMin: number;
  budgetMax: number;
  /** ISO timestamp */
  moveInDate: string;
  leaseMonths: number;
  cleanliness: number;
  sleepSchedule: number;
  guestFrequency: number;
  noiseTolerance: number;
  wfhDays: number;
  temperaturePref: number;
  cookingFrequency: number;
  sharedMeals: number;
  smoker: boolean;
  petsAllowed: boolean;
  /** Mirrors User.location (the profile does not store its own point). */
  location: GeoPoint | null;
  updatedAt: string;
}

export interface ProfileResponse {
  user: SessionUser;
  compatibility: CompatibilityProfileDto | null;
  profileComplete: boolean;
  disclaimer: string;
}

export type CompatibilityProfile = CompatibilityProfileInput;
export type ProfileBasics = z.infer<typeof profileBasicsSchema>;
