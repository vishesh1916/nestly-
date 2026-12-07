import { describe, expect, it } from "vitest";
import { DISCLAIMER } from "@nestly/shared";
import { createDiscoveryService } from "./service";
import type { CandidateRow, DiscoveryRepository } from "./types";

const ME = "11111111-1111-4111-8111-111111111111";

const myProfile = {
  userId: ME,
  budgetMin: 18_000,
  budgetMax: 32_000,
  location: { lat: 26.797, lng: 80.921 },
  cleanliness: 3,
  sleepSchedule: 3,
  guestFrequency: 3,
  noiseTolerance: 3,
  wfhDays: 3,
  temperaturePref: 3,
  cookingFrequency: 3,
  sharedMeals: 3,
};

function candidate(overrides: Partial<CandidateRow> & { id: string }): CandidateRow {
  return {
    displayName: "Candidate",
    bio: null,
    avatarUrl: "https://cdn.example.com/a.png",
    verificationStatus: "EMAIL_VERIFIED",
    budgetMin: 15000,
    budgetMax: 30000,
    moveInDate: new Date(),
    leaseMonths: 11,
    cleanliness: 3,
    sleepSchedule: 3,
    guestFrequency: 3,
    noiseTolerance: 3,
    wfhDays: 3,
    temperaturePref: 3,
    cookingFrequency: 3,
    sharedMeals: 3,
    smoker: false,
    petsAllowed: false,
    distanceKm: 4.2,
    lat: 12.9784,
    lng: 77.6408,
    ...overrides,
  };
}

function repo(rows: CandidateRow[], hasProfile = true): DiscoveryRepository {
  return {
    async findMyProfile() {
      return hasProfile ? myProfile : null;
    },
    async findCandidates() {
      return rows;
    },
  };
}

describe("discovery service", () => {
  it("requires a compatibility profile before browsing", async () => {
    const service = createDiscoveryService({ repo: repo([], false) });
    await expect(service.getDeck(ME)).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("scores, orders by fit and keeps the disclaimer", async () => {
    const service = createDiscoveryService({
      repo: repo([
        candidate({ id: "a", displayName: "Away", cleanliness: 1 }),
        candidate({ id: "b", displayName: "Close", cleanliness: 3 }),
      ]),
    });

    const deck = await service.getDeck(ME);
    expect(deck.candidates.map((c) => c.userId)).toEqual(["b", "a"]);
    expect(deck.candidates[0]?.matchPercentage).toBe(100);
    expect(deck.candidates[1]?.matchPercentage).toBeLessThan(100);
    expect(deck.disclaimer).toBe(DISCLAIMER);
  });

  it("truncates long bios to the deck preview length", async () => {
    const longBio = "a".repeat(400);
    const service = createDiscoveryService({
      repo: repo([candidate({ id: "a", bio: longBio })]),
    });
    const deck = await service.getDeck(ME);
    expect(deck.candidates[0]?.bio.length).toBeLessThanOrEqual(121);
    expect(deck.candidates[0]?.bio.endsWith("…")).toBe(true);
  });

  it("labels the area and bands the distance without sending a pin", async () => {
    const service = createDiscoveryService({
      repo: repo([
        candidate({ id: "a", avatarUrl: null, lat: 26.8526, lng: 81.006 }),
      ]),
    });
    const deck = await service.getDeck(ME);
    const card = deck.candidates[0]!;
    expect(card.avatarUrl).toBe("");
    expect(card.areaLabel).toBe("Gomti Nagar, Lucknow");
    expect(card.distanceBand).toBe("10–25 km away");
    expect(card.budgetRange).toEqual({ min: 15000, max: 30000 });
    const serialized = JSON.stringify(card);
    expect(serialized).not.toContain("distanceKm");
    expect(serialized).not.toContain("26.8526");
    expect(serialized).not.toContain("\"lat\"");
  });

  it("clamps the requested deck size", async () => {
    const service = createDiscoveryService({
      repo: repo(Array.from({ length: 30 }, (_, index) => candidate({ id: `u${index}` }))),
    });
    const deck = await service.getDeck(ME, 500);
    expect(deck.candidates.length).toBeLessThanOrEqual(25);
  });

  it("describes living habits as pills", async () => {
    const service = createDiscoveryService({
      repo: repo([candidate({ id: "a", cleanliness: 5, sleepSchedule: 1 })]),
    });
    const deck = await service.getDeck(ME);
    expect(deck.candidates[0]?.habits.length).toBeGreaterThan(0);
  });
});
