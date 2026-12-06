"use client";

import { useEffect, useRef } from "react";
import type { CircleMarker, Map as LeafletMap } from "leaflet";

interface LocationMapProps {
  value: { lat: number; lng: number } | null;
  onChange: (point: { lat: number; lng: number }) => void;
}

const DEFAULT_CENTER: [number, number] = [12.9716, 77.5946];
const DEFAULT_ZOOM = 12;

export default function LocationMap({ value, onChange }: LocationMapProps): JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<CircleMarker | null>(null);
  const moveMarkerRef = useRef<((lat: number, lng: number, recenter: boolean) => void) | null>(
    null,
  );
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const L = await import("leaflet");
      if (cancelled || !containerRef.current || mapRef.current) return;

      const start: [number, number] = value ? [value.lat, value.lng] : DEFAULT_CENTER;
      const map = L.map(containerRef.current, {
        center: start,
        zoom: DEFAULT_ZOOM,
        scrollWheelZoom: false,
      });

      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);

      const drawMarker = (lat: number, lng: number): void => {
        if (markerRef.current) {
          markerRef.current.setLatLng([lat, lng]);
        } else {
          // A circle marker avoids bundling Leaflet's image assets.
          markerRef.current = L.circleMarker([lat, lng], {
            radius: 9,
            color: "#12695c",
            weight: 3,
            fillColor: "#22a289",
            fillOpacity: 0.85,
          }).addTo(map);
        }
      };

      if (value) drawMarker(value.lat, value.lng);

      moveMarkerRef.current = (lat, lng, recenter) => {
        drawMarker(lat, lng);
        if (recenter) map.setView([lat, lng], Math.max(map.getZoom(), DEFAULT_ZOOM));
      };

      map.on("click", (event) => {
        const lat = Number(event.latlng.lat.toFixed(6));
        const lng = Number(event.latlng.lng.toFixed(6));
        drawMarker(lat, lng);
        onChangeRef.current({ lat, lng });
      });

      mapRef.current = map;
    })();

    return () => {
      cancelled = true;
      moveMarkerRef.current = null;
      markerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // The map is created once; value updates are handled by the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (value) moveMarkerRef.current?.(value.lat, value.lng, true);
  }, [value?.lat, value?.lng, value]);

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label="Map: tap to set your neighbourhood"
      className="h-64 w-full rounded-xl border border-ink/10 bg-brand-50 sm:h-72"
    />
  );
}
