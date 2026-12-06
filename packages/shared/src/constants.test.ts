import { describe, expect, it } from "vitest";
import {
  LIFESTYLE_DIMENSIONS,
  MATCH_WEIGHTS,
  REDIS_KEYS,
  DISCLAIMER,
  CURRENCY,
} from "./constants";

describe("constants", () => {
  it("defines exactly eight lifestyle dimensions with plain-language labels", () => {
    expect(LIFESTYLE_DIMENSIONS).toHaveLength(8);
    for (const dimension of LIFESTYLE_DIMENSIONS) {
      expect(dimension.label.length).toBeGreaterThan(0);
      expect(dimension.help.length).toBeGreaterThan(0);
      expect(dimension.lowLabel).not.toEqual(dimension.highLabel);
      expect(dimension.max).toBeGreaterThan(dimension.min);
    }
  });

  it("never contains protected characteristics", () => {
    const forbidden = [
      "race",
      "religion",
      "ethnicity",
      "caste",
      "gender",
      "sex",
      "orientation",
      "nationality",
      "disability",
      "age",
      "children",
      "family",
    ];
    for (const dimension of LIFESTYLE_DIMENSIONS) {
      for (const term of forbidden) {
        expect(dimension.key.toLowerCase()).not.toContain(term);
        expect(dimension.label.toLowerCase()).not.toContain(term);
      }
    }
  });

  it("weights sum to 1 across the same dimensions", () => {
    const keys = LIFESTYLE_DIMENSIONS.map((d) => d.key);
    expect(Object.keys(MATCH_WEIGHTS).sort()).toEqual([...keys].sort());
    const total = Object.values(MATCH_WEIGHTS).reduce((sum, w) => sum + w, 0);
    expect(total).toBeCloseTo(1, 5);
  });

  it("builds stable redis keys", () => {
    expect(REDIS_KEYS.liked("abc")).toBe("swipes:abc:liked");
    expect(REDIS_KEYS.passed("abc")).toBe("swipes:abc:passed");
    expect(REDIS_KEYS.likesReceived("abc")).toBe("likes:received:abc");
    expect(REDIS_KEYS.swipeRate("abc")).toBe("rate:swipe:abc");
  });

  it("ships the legal disclaimer and a currency", () => {
    expect(DISCLAIMER).toContain("do not discriminate");
    expect(CURRENCY.code).toBe("INR");
  });
});
