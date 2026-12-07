import { describe, expect, it } from "vitest";
import { LAUNCH_CITIES, LAUNCH_NEIGHBOURHOODS } from "./constants";
import { describeLocation, neighbourhoodAtLocation } from "./location";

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
