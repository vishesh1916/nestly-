import { LIFESTYLE_DIMENSIONS, MATCH_WEIGHTS, type LifestyleKey } from "./constants";

/**
 * Compatibility engine.
 *
 * LEGAL: scoring uses lifestyle dimensions only. Do not add protected traits.
 * Race, colour, national origin, religion, sex, gender identity, sexual
 * orientation, familial status, disability and age are never collected and can
 * never influence this score.
 *
 * Stage 2 of the matcher: a weighted similarity across the eight lifestyle
 * dimensions, returned as a 0-100 percentage.
 */

export type LifestyleVector = Record<LifestyleKey, number>;

export const LIFESTYLE_KEYS: readonly LifestyleKey[] = LIFESTYLE_DIMENSIONS.map(
  (dimension) => dimension.key,
);

const RANGE_BY_KEY = LIFESTYLE_DIMENSIONS.reduce(
  (accumulator, dimension) => {
    accumulator[dimension.key] = { min: dimension.min, max: dimension.max };
    return accumulator;
  },
  {} as Record<LifestyleKey, { min: number; max: number }>,
);

export interface DimensionScore {
  key: LifestyleKey;
  weight: number;
  /** 0..1 similarity for this dimension. */
  similarity: number;
}

export interface CompatibilityResult {
  /** 0..100, rounded. */
  percentage: number;
  breakdown: DimensionScore[];
  /** Sum of the weights that were actually compared (1 when nothing is missing). */
  usedWeight: number;
}

/**
 * Similarity curve. A plain linear gap treats "1 vs 3" and "2 vs 3" as equally
 * far apart in spirit, so the normalised gap is raised to this power: near
 * matches stay close to 1 while middling gaps fall off faster. With 1.0 this is
 * the old linear behaviour; everything is still 0..1, symmetric and monotone.
 */
export const SIMILARITY_CURVE = 1.35;

/**
 * Per-dimension similarity in 0..1.
 *
 * The spec describes cosine similarity per dimension. Cosine applied to a
 * single scalar pair is degenerate (it returns 1 for any two non-zero values),
 * so the axis is normalised to 0..1 and compared as `1 - |a - b| / span`. This
 * preserves the spec's weights, its 0..100 output and its required behaviour
 * (identical profiles => 100, opposite extremes => 0) while actually ranking
 * candidates. Values are clamped to the dimension range before comparison.
 */
export function dimensionSimilarity(
  a: number,
  b: number,
  key: LifestyleKey,
): number {
  const range = RANGE_BY_KEY[key];
  const span = range.max - range.min;
  if (span <= 0) return 1;
  const clampedA = Math.min(range.max, Math.max(range.min, a));
  const clampedB = Math.min(range.max, Math.max(range.min, b));
  const linear = 1 - Math.abs(clampedA - clampedB) / span;
  const curved = Math.pow(Math.max(0, Math.min(1, linear)), SIMILARITY_CURVE);
  return Math.max(0, Math.min(1, curved));
}

/**
 * Weighted lifestyle similarity. Missing or non-finite dimensions are skipped
 * and the remaining weights are renormalised, so a partially completed profile
 * still produces a sane score instead of being treated as a mismatch.
 */
export function computeCompatibility(
  a: Partial<LifestyleVector> | null | undefined,
  b: Partial<LifestyleVector> | null | undefined,
): CompatibilityResult {
  const breakdown: DimensionScore[] = [];
  let weighted = 0;
  let usedWeight = 0;

  for (const key of LIFESTYLE_KEYS) {
    const valueA = a?.[key];
    const valueB = b?.[key];
    if (
      typeof valueA !== "number" ||
      typeof valueB !== "number" ||
      !Number.isFinite(valueA) ||
      !Number.isFinite(valueB)
    ) {
      continue;
    }

    const weight = MATCH_WEIGHTS[key];
    const similarity = dimensionSimilarity(valueA, valueB, key);
    breakdown.push({ key, weight, similarity });
    weighted += weight * similarity;
    usedWeight += weight;
  }

  const percentage =
    usedWeight > 0 ? Math.round((weighted / usedWeight) * 100) : 0;

  return {
    percentage: Math.max(0, Math.min(100, percentage)),
    breakdown,
    usedWeight: Number(usedWeight.toFixed(4)),
  };
}

/** Convenience wrapper: just the rounded 0..100 percentage. */
export function matchPercentage(
  a: Partial<LifestyleVector> | null | undefined,
  b: Partial<LifestyleVector> | null | undefined,
): number {
  return computeCompatibility(a, b).percentage;
}

/** Extracts the eight lifestyle values from a profile-like object. */
export function toLifestyleVector(
  profile: Partial<Record<LifestyleKey, number | null | undefined>> | null | undefined,
): Partial<LifestyleVector> {
  if (!profile) return {};
  const vector: Partial<LifestyleVector> = {};
  for (const key of LIFESTYLE_KEYS) {
    const value = profile[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      vector[key] = value;
    }
  }
  return vector;
}

/** Human-readable habit pills for a candidate card (living habits only). */
export function describeLifestyle(
  vector: Partial<LifestyleVector>,
  limit = 3,
): string[] {
  const labels: string[] = [];

  for (const dimension of LIFESTYLE_DIMENSIONS) {
    const value = vector[dimension.key];
    if (typeof value !== "number") continue;

    const span = dimension.max - dimension.min;
    const position = span > 0 ? (value - dimension.min) / span : 0.5;
    if (position <= 0.2) labels.push(dimension.lowLabel);
    else if (position >= 0.8) labels.push(dimension.highLabel);
    if (labels.length >= limit) break;
  }

  return labels;
}
