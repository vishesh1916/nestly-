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
