import { describe, expect, it } from "vitest";
import { LAUNCH_CITIES, LAUNCH_NEIGHBOURHOODS } from "./constants";
import {
  areaNameAt,
  describeLocation,
  describeProximity,
  distanceBand,
  neighbourhoodAtLocation,
} from "./location";

describe("location labels", () => {
  it("offers Lucknow as a launch city", () => {
    expect(LAUNCH_CITIES).toContain("Lucknow");
    expect(LAUNCH_NEIGHBOURHOODS.filter((area) => area.city === "Lucknow").length).toBeGreaterThan(
      2,
    );
  });

  it("names the area a chip picks, not a distant city", () => {
    const gomtiNagar = LAUNCH_NEIGHBOURHOODS.find((area) => area.id === "gomti-nagar")!;
    expect(neighbourhoodAtLocation(gomtiNagar)).toBe(gomtiNagar);
    expect(describeLocation(gomtiNagar)).toBe("Gomti Nagar, Lucknow");
  });

  it("labels a custom pin with the nearest launch area and its distance", () => {
    expect(describeLocation({ lat: 26.77516, lng: 80.923836 })).toBe(
      "Alambagh, Lucknow · about 2 km from your pin",
    );
  });

  it("does not claim a city for a pin far from every launch area", () => {
    expect(describeLocation({ lat: 35.6762, lng: 139.6503 })).toBe("Custom pin");
  });

  it("has nothing to say without a pin", () => {
    expect(describeLocation(null)).toBeNull();
    expect(neighbourhoodAtLocation(null)).toBeNull();
  });
});

describe("distance bands", () => {
  it("never shows an exact distance", () => {
    expect(distanceBand(0)).toBe("Under 1 km away");
    expect(distanceBand(0.4)).toBe("Under 1 km away");
    expect(distanceBand(1.5)).toBe("1–2 km away");
    expect(distanceBand(3.4)).toBe("2–5 km away");
    expect(distanceBand(7)).toBe("5–10 km away");
    expect(distanceBand(14.2)).toBe("10–25 km away");
    expect(distanceBand(40)).toBe("25 km+ away");
    expect(distanceBand(0, true)).toBe("Same area");
  });
});

describe("proximity for someone else", () => {
  const gomtiNagar = LAUNCH_NEIGHBOURHOODS.find((area) => area.id === "gomti-nagar")!;
  const alambagh = LAUNCH_NEIGHBOURHOODS.find((area) => area.id === "alambagh")!;

  it("names their area and bands the distance", () => {
    expect(describeProximity(alambagh, gomtiNagar)).toEqual({
      areaLabel: "Gomti Nagar, Lucknow",
      distanceBand: "10–25 km away",
    });
  });

  it("says same area only when both pins are the same chip", () => {
    expect(describeProximity(gomtiNagar, gomtiNagar)).toEqual({
      areaLabel: "Gomti Nagar, Lucknow",
      distanceBand: "Same area",
    });
  });

  it("leaves a custom pin unnamed", () => {
    const custom = { lat: 26.77516, lng: 80.923836 };
    expect(describeProximity(alambagh, custom)).toEqual({
      areaLabel: null,
      distanceBand: "2–5 km away",
    });
    expect(areaNameAt(custom)).toBeNull();
  });

  it("cannot band a distance without both pins", () => {
    expect(describeProximity(null, gomtiNagar)).toEqual({
      areaLabel: "Gomti Nagar, Lucknow",
      distanceBand: null,
    });
    expect(describeProximity(gomtiNagar, null)).toEqual({
      areaLabel: null,
      distanceBand: null,
    });
  });
});
