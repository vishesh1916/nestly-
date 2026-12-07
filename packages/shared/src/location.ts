import { LAUNCH_NEIGHBOURHOODS, type LaunchNeighbourhood } from "./constants";
import type { GeoPoint } from "./schemas/common";

const KM_PER_DEGREE = 111;

/** A chip in the picker sits on its exact coordinates, so any small rounding still matches. */
const SAME_AREA_KM = 0.5;

/** Flat-earth distance. Only used to label a pin, never to filter matches. */
export function pointDistanceKm(
  a: GeoPoint,
  b: Pick<LaunchNeighbourhood, "lat" | "lng">,
): number {
  const latKm = (b.lat - a.lat) * KM_PER_DEGREE;
  const lngKm =
    (b.lng - a.lng) * KM_PER_DEGREE * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(latKm, lngKm);
}

/** The launch area whose chip produced this pin, if it was picked rather than dropped. */
export function neighbourhoodAtLocation(
  location: GeoPoint | null,
): LaunchNeighbourhood | null {
  if (!location) return null;
  let best: { area: LaunchNeighbourhood; km: number } | null = null;
  for (const area of LAUNCH_NEIGHBOURHOODS) {
    const km = pointDistanceKm(location, area);
    if (!best || km < best.km) best = { area, km };
  }
  return best && best.km <= SAME_AREA_KM ? best.area : null;
}

/**
 * The address line for a saved pin.
 *
 * A picked chip reads as the area the user chose ("Gomti Nagar, Lucknow"). A
 * custom pin reads as the closest launch area with its distance, so it is never
 * mistaken for an exact address. Far from every launch area it stays "Custom
 * pin" rather than naming a city hundreds of kilometres away.
 */
export function describeLocation(location: GeoPoint | null): string | null {
  if (!location) return null;
  const exact = neighbourhoodAtLocation(location);
  if (exact) return `${exact.name}, ${exact.city}`;

  let nearest: { area: LaunchNeighbourhood; km: number } | null = null;
  for (const area of LAUNCH_NEIGHBOURHOODS) {
    const km = pointDistanceKm(location, area);
    if (!nearest || km < nearest.km) nearest = { area, km };
  }
  if (!nearest) return null;
  if (nearest.km > 60) return "Custom pin";

  return `${nearest.area.name}, ${nearest.area.city} · about ${Math.max(
    1,
    Math.round(nearest.km),
  )} km from your pin`;
}

/**
 * Another person's area, and only when their pin sits on a launch chip.
 * A custom pin stays unnamed: guessing the nearest city would misplace it.
 */
export function areaNameAt(location: GeoPoint | null): string | null {
  const area = neighbourhoodAtLocation(location);
  return area ? `${area.name}, ${area.city}` : null;
}

/**
 * Coarse distance for someone else's card. A single decimal kilometre shown
 * repeatedly lets a stranger triangulate a home, and "0 km away" reads as a bug,
 * so the UI only ever gets a band.
 */
export function distanceBand(distanceKm: number, sameArea = false): string {
  if (sameArea) return "Same area";
  if (!Number.isFinite(distanceKm)) return "Distance unavailable";
  const km = Math.max(0, distanceKm);
  if (km < 1) return "Under 1 km away";
  if (km < 2) return "1–2 km away";
  if (km < 5) return "2–5 km away";
  if (km < 10) return "5–10 km away";
  if (km < 25) return "10–25 km away";
  return "25 km+ away";
}

export interface ProximityLabel {
  /** "Gomti Nagar, Lucknow" when their pin is a launch chip, else null. */
  areaLabel: string | null;
  /** "Same area", "2–5 km away", … or null when either pin is missing. */
  distanceBand: string | null;
}

/**
 * Server-side proximity line for someone else. Computed from both pins so no
 * raw coordinates or exact distance ever reaches the browser.
 */
export function describeProximity(
  viewer: GeoPoint | null,
  other: GeoPoint | null,
): ProximityLabel {
  if (!other) return { areaLabel: null, distanceBand: null };

  const areaLabel = areaNameAt(other);
  if (!viewer) return { areaLabel, distanceBand: null };

  const mine = neighbourhoodAtLocation(viewer);
  const theirs = neighbourhoodAtLocation(other);
  const sameArea = mine !== null && theirs !== null && mine.id === theirs.id;

  return {
    areaLabel,
    distanceBand: distanceBand(pointDistanceKm(viewer, other), sameArea),
  };
}
