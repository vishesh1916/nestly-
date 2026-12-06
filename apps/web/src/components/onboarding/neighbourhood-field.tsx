"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { LAUNCH_CITIES, LAUNCH_NEIGHBOURHOODS, type GeoPoint } from "@nestly/shared";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";

const LocationMap = dynamic(() => import("./location-map"), {
  ssr: false,
  loading: () => <div className="h-64 w-full animate-pulse rounded-xl bg-ink/5 sm:h-72" />,
});

interface NeighbourhoodFieldProps {
  value: GeoPoint | null;
  selectedId: string | null;
  onChange: (point: GeoPoint, neighbourhoodId: string | null) => void;
  onError: (message: string | null) => void;
}

/**
 * One-tap neighbourhood chips are the primary way to set a location: they need
 * no map tiles, no geolocation permission and no network round trip. The map
 * is an optional precision tool for anyone who wants to drop an exact pin.
 */
export function NeighbourhoodField({
  value,
  selectedId,
  onChange,
  onError,
}: NeighbourhoodFieldProps): JSX.Element {
  const [showMap, setShowMap] = useState(false);
  // Start on the city of the saved area, so editing keeps you where you were.
  const [city, setCity] = useState<string>(
    () => LAUNCH_NEIGHBOURHOODS.find((item) => item.id === selectedId)?.city ?? LAUNCH_CITIES[0],
  );
  const areas = LAUNCH_NEIGHBOURHOODS.filter((item) => item.city === city);

  function useCurrentLocation(): void {
    if (!("geolocation" in navigator)) {
      onError("Your browser cannot share a location. Pick a neighbourhood instead.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        onChange(
          {
            lat: Number(position.coords.latitude.toFixed(6)),
            lng: Number(position.coords.longitude.toFixed(6)),
          },
          null,
        );
        onError(null);
      },
      () => onError("Could not read your location. Pick a neighbourhood instead."),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  return (
    <div className="space-y-3">
      <div
        role="group"
        aria-label="City"
        className="-mx-1 flex flex-wrap gap-1.5 px-1"
      >
        {LAUNCH_CITIES.map((cityName) => {
          const active = city === cityName;
          return (
            <button
              key={cityName}
              type="button"
              aria-pressed={active}
              onClick={() => setCity(cityName)}
              className={cn(
                "rounded-full border-2 px-3 py-1 text-[12px] font-semibold transition-colors",
                active
                  ? "border-ink bg-ink text-paper"
                  : "border-ink/15 bg-card text-ink/70 hover:border-ink/35",
              )}
            >
              {cityName}
            </button>
          );
        })}
      </div>

      <div
        role="group"
        aria-label={`Neighbourhoods in ${city}`}
        className="grid grid-cols-2 gap-1.5 sm:grid-cols-3"
      >
        {areas.map((neighbourhood) => {
          const active = selectedId === neighbourhood.id;
          return (
            <button
              key={neighbourhood.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                onChange({ lat: neighbourhood.lat, lng: neighbourhood.lng }, neighbourhood.id);
                onError(null);
              }}
              className={cn(
                "rounded-xl border-2 px-2.5 py-2 text-[12px] font-semibold transition-colors",
                active
                  ? "border-ink bg-bloom-300 text-ink"
                  : "border-ink/15 bg-card text-ink/70 hover:border-ink/35",
              )}
            >
              {neighbourhood.name}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" size="sm" onClick={useCurrentLocation}>
          Use my current location
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setShowMap((open) => !open)}>
          {showMap ? "Hide the map" : "Drop a pin instead"}
        </Button>
      </div>

      {value ? (
        <p className="text-xs text-ink/55">
          {selectedId
            ? (() => {
                const area = LAUNCH_NEIGHBOURHOODS.find((item) => item.id === selectedId);
                return area ? `${area.city}, ${area.name}` : "Custom pin";
              })()
            : "Custom pin"}{" "}
          · {value.lat.toFixed(4)}, {value.lng.toFixed(4)}
        </p>
      ) : (
        <p className="text-xs text-ink/55">No location selected yet</p>
      )}

      {showMap ? (
        <LocationMap
          value={value}
          onChange={(point) => {
            onChange(point, null);
            onError(null);
          }}
        />
      ) : null}
    </div>
  );
}
