import { beforeEach, describe, expect, it } from "vitest";
import type { CompatibilityProfileInput } from "@nestly/shared";
import { createProfileService, type ProfileService } from "./service";
import type { ProfileRepository, StoredProfileRow } from "./repository";
import type { AvatarStorage, AvatarUpload } from "./storage";
import type { UserRecord } from "../auth/types";

const USER_ID = "11111111-1111-4111-8111-111111111111";

const validInput: CompatibilityProfileInput = {
  budgetMin: 18000,
  budgetMax: 32000,
  moveInDate: new Date("2026-02-01T00:00:00.000Z"),
  leaseMonths: 11,
  cleanliness: 4,
  sleepSchedule: 2,
  guestFrequency: 2,
  noiseTolerance: 3,
  wfhDays: 3,
  temperaturePref: 3,
  cookingFrequency: 4,
  sharedMeals: 2,
  smoker: false,
  petsAllowed: false,
  location: { lat: 12.9716, lng: 77.5946 },
};

interface FakeRepo extends ProfileRepository {
  user: UserRecord;
  profile: StoredProfileRow | null;
}

function createFakeRepo(overrides?: Partial<UserRecord>): FakeRepo {
  const user: UserRecord = {
    id: USER_ID,
    email: "asha@example.com",
    displayName: "Asha",
    bio: null,
    avatarUrl: null,
    location: null,
    verificationStatus: "EMAIL_VERIFIED",
    isAdmin: false,
    isPaused: false,
    createdAt: new Date("2025-12-01T10:00:00.000Z"),
    ...overrides,
  };

  const repo: FakeRepo = {
    user,
    profile: null,
    async findUser(id) {
      return id === user.id ? user : null;
    },
    async findProfile() {
      return repo.profile;
    },
    async saveProfile(_userId, input) {
      user.location = input.location;
      repo.profile = {
        userId: USER_ID,
        budgetMin: input.budgetMin,
        budgetMax: input.budgetMax,
        moveInDate: input.moveInDate,
        leaseMonths: input.leaseMonths,
        cleanliness: input.cleanliness,
        sleepSchedule: input.sleepSchedule,
        guestFrequency: input.guestFrequency,
        noiseTolerance: input.noiseTolerance,
        wfhDays: input.wfhDays,
        temperaturePref: input.temperaturePref,
        cookingFrequency: input.cookingFrequency,
        sharedMeals: input.sharedMeals,
        smoker: input.smoker,
        petsAllowed: input.petsAllowed,
        updatedAt: new Date("2025-12-04T10:00:00.000Z"),
      };
    },
    async updateBasics(_userId, data) {
      if (data.displayName !== undefined) user.displayName = data.displayName;
      if (data.bio !== undefined) user.bio = data.bio;
    },
    async setAvatarUrl(_userId, avatarUrl) {
      user.avatarUrl = avatarUrl;
    },
    async setLocation(_userId, point) {
      user.location = point;
    },
    async hasProfile() {
      return repo.profile !== null;
    },
  };
  return repo;
}

function createFakeStorage(): AvatarStorage & { uploads: AvatarUpload[] } {
  const uploads: AvatarUpload[] = [];
  return {
    uploads,
    async uploadAvatar(input) {
      uploads.push(input);
      return `https://cdn.example.com/avatars/${input.userId}.png`;
    },
  };
}

describe("profile service", () => {
  let repo: FakeRepo;
  let storage: ReturnType<typeof createFakeStorage>;
  let service: ProfileService;

  beforeEach(() => {
    repo = createFakeRepo();
    storage = createFakeStorage();
    service = createProfileService({ repo, storage });
  });

  it("throws 404 for an unknown user", async () => {
    await expect(service.getProfile("22222222-2222-4222-8222-222222222222")).rejects.toMatchObject(
      { statusCode: 404 },
    );
  });

  it("returns an empty profile before onboarding", async () => {
    const profile = await service.getProfile(USER_ID);
    expect(profile.compatibility).toBeNull();
    expect(profile.profileComplete).toBe(false);
    expect(profile.disclaimer).toContain("do not discriminate");
  });

  it("saves the compatibility profile with its location and reads it back", async () => {
    const saved = await service.saveProfile(USER_ID, validInput);
    expect(saved.compatibility).not.toBeNull();
    expect(saved.compatibility?.budgetMax).toBe(32000);
    expect(saved.compatibility?.location).toEqual({ lat: 12.9716, lng: 77.5946 });
    expect(saved.compatibility?.moveInDate).toBe("2026-02-01T00:00:00.000Z");
    expect(saved.compatibility?.sharedMeals).toBe(2);

    const reread = await service.getProfile(USER_ID);
    expect(reread.compatibility?.cleanliness).toBe(4);
  });

  it("marks the profile complete as soon as the fit test is saved", async () => {
    // A photo is optional: deck eligibility is the compatibility profile itself.
    const saved = await service.saveProfile(USER_ID, validInput);
    expect(saved.profileComplete).toBe(true);
    expect(saved.user.avatarUrl).toBeNull();

    await service.uploadAvatar(USER_ID, {
      buffer: Buffer.from("png-bytes"),
      mimetype: "image/png",
    });
    expect((await service.getProfile(USER_ID)).profileComplete).toBe(true);
  });

  it("updates bio + display name and an optional location", async () => {
    const updated = await service.updateBasics(USER_ID, {
      displayName: "Asha R",
      bio: "Tidy, early riser, vegetarian kitchen.",
      location: { lat: 12.95, lng: 77.6 },
    });
    expect(updated.user.displayName).toBe("Asha R");
    expect(updated.user.bio).toContain("early riser");
    expect(updated.user.location).toEqual({ lat: 12.95, lng: 77.6 });
  });

  it("rejects unsupported or oversized avatars", async () => {
    await expect(
      service.uploadAvatar(USER_ID, { buffer: Buffer.from("gif"), mimetype: "image/gif" }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    await expect(
      service.uploadAvatar(USER_ID, {
        buffer: Buffer.alloc(2 * 1024 * 1024 + 1),
        mimetype: "image/png",
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    expect(storage.uploads).toHaveLength(0);
  });

  it("stores the uploaded avatar url on the user", async () => {
    const result = await service.uploadAvatar(USER_ID, {
      buffer: Buffer.from("jpeg-bytes"),
      mimetype: "image/jpeg",
    });
    expect(result.avatarUrl).toContain("cdn.example.com");
    expect(repo.user.avatarUrl).toBe(result.avatarUrl);
  });
});
