import {
  DISCLAIMER,
  MAX_AVATAR_BYTES,
  type CompatibilityProfileInput,
  type CompatibilityProfileDto,
  type GeoPoint,
  type ProfileBasics,
  type ProfileResponse,
} from "@nestly/shared";
import { errors } from "../../lib/errors";
import { toSessionUser } from "../../lib/serializers";
import type { AvatarStorage } from "./storage";
import type { ProfileRepository, StoredProfileRow } from "./repository";

export interface ProfileServiceDeps {
  repo: ProfileRepository;
  storage: AvatarStorage;
}

export interface UploadedAvatar {
  buffer: Buffer;
  mimetype: string;
}

export interface ProfileService {
  getProfile(userId: string): Promise<ProfileResponse>;
  saveProfile(userId: string, input: CompatibilityProfileInput): Promise<ProfileResponse>;
  updateBasics(userId: string, basics: ProfileBasics): Promise<ProfileResponse>;
  uploadAvatar(userId: string, file: UploadedAvatar): Promise<{ avatarUrl: string }>;
}

const ALLOWED_AVATAR_MIMES = ["image/jpeg", "image/png", "image/webp"] as const;
type AllowedMime = (typeof ALLOWED_AVATAR_MIMES)[number];

function isAllowedMime(mime: string): mime is AllowedMime {
  return (ALLOWED_AVATAR_MIMES as readonly string[]).includes(mime);
}

function toDto(
  profile: StoredProfileRow,
  location: GeoPoint | null,
): CompatibilityProfileDto {
  return {
    budgetMin: profile.budgetMin,
    budgetMax: profile.budgetMax,
    moveInDate: profile.moveInDate.toISOString(),
    leaseMonths: profile.leaseMonths,
    cleanliness: profile.cleanliness,
    sleepSchedule: profile.sleepSchedule,
    guestFrequency: profile.guestFrequency,
    noiseTolerance: profile.noiseTolerance,
    wfhDays: profile.wfhDays,
    temperaturePref: profile.temperaturePref,
    cookingFrequency: profile.cookingFrequency,
    sharedMeals: profile.sharedMeals,
    smoker: profile.smoker,
    petsAllowed: profile.petsAllowed,
    location,
    updatedAt: profile.updatedAt.toISOString(),
  };
}

export function createProfileService(deps: ProfileServiceDeps): ProfileService {
  const { repo } = deps;

  async function buildResponse(userId: string): Promise<ProfileResponse> {
    const user = await repo.findUser(userId);
    if (!user) throw errors.notFound("Profile not found");
    const profile = await repo.findProfile(userId);

    return {
      user: toSessionUser(user),
      compatibility: profile ? toDto(profile, user.location) : null,
      // A photo is optional: the compatibility profile is what makes someone
      // matchable, and requiring an upload blocked real sign-ups.
      profileComplete: profile !== null,
      disclaimer: DISCLAIMER,
    };
  }

  return {
    getProfile: buildResponse,

    async saveProfile(userId, input) {
      const user = await repo.findUser(userId);
      if (!user) throw errors.notFound("Profile not found");
      await repo.saveProfile(userId, input);
      return buildResponse(userId);
    },

    async updateBasics(userId, basics) {
      const user = await repo.findUser(userId);
      if (!user) throw errors.notFound("Profile not found");
      await repo.updateBasics(userId, {
        displayName: basics.displayName,
        ...(basics.bio !== undefined ? { bio: basics.bio } : {}),
      });
      if (basics.location) {
        await repo.setLocation(userId, basics.location);
      }
      return buildResponse(userId);
    },

    async uploadAvatar(userId, file) {
      if (!isAllowedMime(file.mimetype)) {
        throw errors.validation("Avatar must be a JPEG, PNG or WebP image");
      }
      if (file.buffer.byteLength === 0) {
        throw errors.validation("That image is empty");
      }
      if (file.buffer.byteLength > MAX_AVATAR_BYTES) {
        throw errors.validation("Avatar must be 2 MB or smaller");
      }

      const avatarUrl = await deps.storage.uploadAvatar({
        userId,
        buffer: file.buffer,
        mime: file.mimetype,
      });
      await repo.setAvatarUrl(userId, avatarUrl);
      return { avatarUrl };
    },
  };
}
