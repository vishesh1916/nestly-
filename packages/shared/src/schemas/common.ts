import { z } from "zod";

/** Canonical UUID v4 strings only. */
export const uuidSchema = z.string().uuid();

/** WGS84 point. Stored as PostGIS `geography(Point,4326)` on the API side. */
export const geoPointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export type GeoPoint = z.infer<typeof geoPointSchema>;

/** ISO 8601 date-time (or `YYYY-MM-DD`) coerced to a Date. */
export const isoDateTimeSchema = z.coerce.date();

export const errorEnvelopeSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
  }),
});

export type ErrorEnvelope = z.infer<typeof errorEnvelopeSchema>;

/** Error codes returned by the API. The web app switches on these. */
export const API_ERROR_CODES = {
  VALIDATION_ERROR: "VALIDATION_ERROR",
  UNAUTHENTICATED: "UNAUTHENTICATED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  CSRF_FAILED: "CSRF_FAILED",
  RATE_LIMITED: "RATE_LIMITED",
  AUTH_UNAVAILABLE: "AUTH_UNAVAILABLE",
  INTERNAL_ERROR: "INTERNAL_ERROR",
} as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[keyof typeof API_ERROR_CODES];

/** Strips HTML and control characters, collapses whitespace, enforces max length. */
export function sanitizePlainText(input: string, maxLength: number): string {
  return input
    .replace(/<[^>]*>/g, " ")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}
