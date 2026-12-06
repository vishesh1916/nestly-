import { describe, expect, it } from "vitest";
import {
  SIMILARITY_CURVE,
  computeCompatibility,
  describeLifestyle,
  dimensionSimilarity,
  matchPercentage,
  toLifestyleVector,
  type LifestyleVector,
} from "./matching";
import { LIFESTYLE_DIMENSIONS, MATCH_WEIGHTS } from "./constants";

const identical: LifestyleVector = {
  cleanliness: 3,
  sleepSchedule: 3,
  guestFrequency: 3,
  noiseTolerance: 3,
  wfhDays: 3,
  temperaturePref: 3,
  cookingFrequency: 3,
  sharedMeals: 3,
};

describe("compatibility engine", () => {
  it("returns 100 for identical profiles", () => {
    expect(matchPercentage(identical, identical)).toBe(100);
  });

  it("returns 100 for identical extreme profiles", () => {
    const maxed: LifestyleVector = {
      cleanliness: 5,
      sleepSchedule: 5,
      guestFrequency: 5,
      noiseTolerance: 5,
      wfhDays: 7,
      temperaturePref: 5,
      cookingFrequency: 5,
      sharedMeals: 5,
    };
    expect(matchPercentage(maxed, maxed)).toBe(100);
  });

  it("returns 0 for opposite extremes of every dimension", () => {
    const low: LifestyleVector = {
      cleanliness: 1,
      sleepSchedule: 1,
      guestFrequency: 1,
      noiseTolerance: 1,
      wfhDays: 0,
      temperaturePref: 1,
      cookingFrequency: 1,
      sharedMeals: 1,
    };
    const high: LifestyleVector = {
      cleanliness: 5,
      sleepSchedule: 5,
      guestFrequency: 5,
      noiseTolerance: 5,
      wfhDays: 7,
      temperaturePref: 5,
      cookingFrequency: 5,
      sharedMeals: 5,
    };
    expect(matchPercentage(low, high)).toBe(0);
  });

  it("scores a single differing dimension proportionally to its weight", () => {
    const other = { ...identical, cleanliness: 5 }; // 2 of 4 steps => 0.5 linear
    const result = computeCompatibility(identical, other);
    // Only cleanliness loses weight, and the 0.5 linear gap is curved down to
    // 0.5^SIMILARITY_CURVE ≈ 0.392, so 1 - 0.20 * (1 - 0.392) = 0.878 => 88.
    const similarity = Math.pow(0.5, SIMILARITY_CURVE);
    expect(result.percentage).toBe(Math.round((1 - MATCH_WEIGHTS.cleanliness * (1 - similarity)) * 100));
    expect(result.percentage).toBe(88);
    expect(result.breakdown).toHaveLength(8);
  });

  it("uses the documented weights and renormalises missing dimensions", () => {
    const partialA = { cleanliness: 4, sleepSchedule: 2 };
    const partialB = { cleanliness: 4, sleepSchedule: 4 };
    const result = computeCompatibility(partialA, partialB);

    const expectedWeight = MATCH_WEIGHTS.cleanliness + MATCH_WEIGHTS.sleepSchedule;
    expect(result.usedWeight).toBeCloseTo(expectedWeight, 4);
    // cleanliness matches exactly; sleepSchedule is 2 apart out of 4 => 0.5 linear
    const expected =
      (MATCH_WEIGHTS.cleanliness * 1 +
        MATCH_WEIGHTS.sleepSchedule * Math.pow(0.5, SIMILARITY_CURVE)) /
      expectedWeight;
    expect(result.percentage).toBe(Math.round(expected * 100));
  });

  it("ignores null/undefined/NaN dimensions instead of treating them as a mismatch", () => {
    const withGaps = {
      ...identical,
      guestFrequency: undefined,
      noiseTolerance: null,
      wfhDays: Number.NaN,
    } as unknown as Partial<LifestyleVector>;

    const result = computeCompatibility(identical, withGaps);
    expect(result.percentage).toBe(100);
    expect(result.breakdown).toHaveLength(5);
    expect(result.usedWeight).toBeLessThan(1);
    expect(result.usedWeight).toBeGreaterThan(0);
  });

  it("returns 0 when nothing can be compared", () => {
    expect(computeCompatibility(null, identical).percentage).toBe(0);
    expect(computeCompatibility({}, {}).percentage).toBe(0);
  });

  it("clamps out-of-range values before comparing", () => {
    expect(dimensionSimilarity(9, 5, "cleanliness")).toBe(1);
    expect(dimensionSimilarity(-3, 1, "cleanliness")).toBe(1);
  });

  it("treats wfhDays (0-7) as its own range", () => {
    expect(dimensionSimilarity(0, 7, "wfhDays")).toBe(0);
    expect(dimensionSimilarity(0, 0, "wfhDays")).toBe(1);
    expect(dimensionSimilarity(3.5, 3.5, "wfhDays")).toBe(1);
  });

  it("is symmetric", () => {
    const a = { ...identical, cleanliness: 1, guestFrequency: 5 };
    const b = { ...identical, cleanliness: 4, guestFrequency: 2 };
    expect(matchPercentage(a, b)).toBe(matchPercentage(b, a));
  });

  it("covers every lifestyle dimension exactly once", () => {
    const keys = computeCompatibility(identical, identical).breakdown.map((b) => b.key);
    expect(keys.sort()).toEqual(LIFESTYLE_DIMENSIONS.map((d) => d.key).sort());
  });
});

describe("lifestyle helpers", () => {
  it("builds a vector from a profile-ish object", () => {
    const vector = toLifestyleVector({ ...identical, sharedMeals: null });
    expect(Object.keys(vector)).toHaveLength(7);
    expect(vector.sharedMeals).toBeUndefined();
  });

  it("describes habits as plain-language pills", () => {
    const pills = describeLifestyle({
      ...identical,
      cleanliness: 5,
      sleepSchedule: 1,
      guestFrequency: 1,
    });
    expect(pills.length).toBeGreaterThan(0);
    expect(pills.length).toBeLessThanOrEqual(3);
    expect(pills[0]).toBe("Spotless");
  });
});
