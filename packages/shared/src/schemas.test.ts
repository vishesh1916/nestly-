import { describe, expect, it } from "vitest";
import { otpSendSchema, otpVerifySchema } from "./schemas/auth";
import {
  compatibilityProfileSchema,
  profileBasicsSchema,
} from "./schemas/profile";
import { sanitizePlainText } from "./schemas/common";

const validProfile = {
  budgetMin: 15000,
  budgetMax: 30000,
  moveInDate: "2026-01-15T00:00:00.000Z",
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
  petsAllowed: true,
  location: { lat: 12.9716, lng: 77.5946 },
};

describe("compatibilityProfileSchema", () => {
  it("accepts a valid lifestyle-only profile and coerces the date", () => {
    const parsed = compatibilityProfileSchema.parse(validProfile);
    expect(parsed.moveInDate).toBeInstanceOf(Date);
    expect(parsed.budgetMax).toBe(30000);
  });

  it("rejects a budget where min exceeds max", () => {
    const result = compatibilityProfileSchema.safeParse({
      ...validProfile,
      budgetMin: 40000,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["budgetMax"]);
    }
  });

  it("rejects out-of-range lifestyle values", () => {
    expect(
      compatibilityProfileSchema.safeParse({ ...validProfile, cleanliness: 6 })
        .success,
    ).toBe(false);
    expect(
      compatibilityProfileSchema.safeParse({ ...validProfile, wfhDays: 8 }).success,
    ).toBe(false);
  });

  it("rejects protected characteristics posted as unknown fields (strict)", () => {
    for (const extra of [
      { religion: "any" },
      { race: "any" },
      { gender: "any" },
      { age: 27 },
      { nationality: "any" },
      { disability: "none" },
    ]) {
      expect(
        compatibilityProfileSchema.safeParse({ ...validProfile, ...extra }).success,
      ).toBe(false);
    }
  });

  it("rejects a move-in date more than a year away", () => {
    const tooFar = new Date(Date.now() + 400 * 24 * 60 * 60 * 1000).toISOString();
    expect(
      compatibilityProfileSchema.safeParse({ ...validProfile, moveInDate: tooFar })
        .success,
    ).toBe(false);
  });

  it("requires a location point", () => {
    const { location: _omitted, ...withoutLocation } = validProfile;
    expect(compatibilityProfileSchema.safeParse(withoutLocation).success).toBe(false);
  });
});

describe("profileBasicsSchema", () => {
  it("strips HTML from the bio", () => {
    const parsed = profileBasicsSchema.parse({
      displayName: "Asha",
      bio: "<script>alert(1)</script>Quiet, tidy, <b>vegetarian kitchen</b>",
    });
    expect(parsed.bio).toBe("alert(1) Quiet, tidy, vegetarian kitchen");
    expect(parsed.bio).not.toContain("<");
  });

  it("rejects unknown fields and ids supplied by the client", () => {
    expect(
      profileBasicsSchema.safeParse({ displayName: "Asha", userId: "x" }).success,
    ).toBe(false);
  });

  it("requires a sensible display name", () => {
    expect(profileBasicsSchema.safeParse({ displayName: "A" }).success).toBe(false);
    expect(profileBasicsSchema.safeParse({ displayName: "Asha R" }).success).toBe(true);
  });
});

describe("auth schemas", () => {
  it("normalises email casing and whitespace", () => {
    const parsed = otpSendSchema.parse({ email: "  Hello@Example.COM " });
    expect(parsed.email).toBe("hello@example.com");
  });

  it("only accepts 6-digit OTP codes", () => {
    expect(
      otpVerifySchema.safeParse({ email: "a@b.co", token: "123456" }).success,
    ).toBe(true);
    expect(
      otpVerifySchema.safeParse({ email: "a@b.co", token: "12345" }).success,
    ).toBe(false);
  });
});

describe("sanitizePlainText", () => {
  it("removes tags, control characters and collapses whitespace", () => {
    expect(sanitizePlainText("<b>hi</b>\n\n  there\u0000", 100)).toBe("hi there");
  });

  it("truncates to the max length", () => {
    expect(sanitizePlainText("abcdefghij", 5)).toBe("abcde");
  });
});
