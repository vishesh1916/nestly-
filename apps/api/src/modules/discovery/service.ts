import {
  DECK_BIO_PREVIEW_LENGTH,
  DECK_CANDIDATE_OVERSCAN,
  DECK_DEFAULT_LIMIT,
  DECK_MAX_LIMIT,
  DISCLAIMER,
  DISCOVERY_RADIUS_METERS,
  describeLifestyle,
  describeProximity,
  matchPercentage,
  toLifestyleVector,
  type DeckCandidate,
  type DeckResponse,
} from "@nestly/shared";
import { errors } from "../../lib/errors";
import type { DiscoveryRepository } from "./types";

export interface DiscoveryServiceDeps {
  repo: DiscoveryRepository;
}

export interface DiscoveryService {
  getDeck(userId: string, limit?: number): Promise<DeckResponse>;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Jaccard overlap of two budget ranges, 0..1. Stage 1 already ensures > 0. */
function budgetOverlap(
  aMin: number,
  aMax: number,
  bMin: number,
  bMax: number,
): number {
  const overlap = Math.min(aMax, bMax) - Math.max(aMin, bMin);
  const union = Math.max(aMax, bMax) - Math.min(aMin, bMin);
  if (union <= 0) return 1;
  return clamp01(overlap / union);
}

const RADIUS_KM = DISCOVERY_RADIUS_METERS / 1000;

/** 1 at the same neighbourhood, 0 at the edge of the search radius. */
function proximity(distanceKm: number): number {
  return 1 - clamp01(distanceKm / RADIUS_KM);
}

/**
 * Deck ordering. Lifestyle similarity dominates, but a 100% match on the other
 * side of the city is a worse flatmate lead than a 95% match around the corner,
 * so budget fit and distance carry the rest of the weight. The percentage shown
 * on the card stays lifestyle-only — that is what the copy promises.
 */
const RANK_WEIGHTS = { lifestyle: 0.8, budget: 0.12, proximity: 0.08 } as const;

function previewBio(bio: string | null): string {
  const clean = (bio ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= DECK_BIO_PREVIEW_LENGTH) return clean;
  const clipped = clean.slice(0, DECK_BIO_PREVIEW_LENGTH);
  const lastSpace = clipped.lastIndexOf(" ");
  return `${(lastSpace > 60 ? clipped.slice(0, lastSpace) : clipped).trimEnd()}…`;
}

export function createDiscoveryService(deps: DiscoveryServiceDeps): DiscoveryService {
  const { repo } = deps;

  return {
    async getDeck(userId, requestedLimit = DECK_DEFAULT_LIMIT) {
      const limit = Math.min(
        DECK_MAX_LIMIT,
        Math.max(1, Math.trunc(Number.isFinite(requestedLimit) ? requestedLimit : DECK_DEFAULT_LIMIT)),
      );

      const myProfile = await repo.findMyProfile(userId);
      if (!myProfile) {
        throw errors.conflict(
          "Complete your living compatibility profile before browsing matches",
        );
      }

      const rows = await repo.findCandidates(userId, limit * DECK_CANDIDATE_OVERSCAN);
      const mine = toLifestyleVector(myProfile);
      const myLocation = myProfile.location;

      const ranked = rows.map((row) => {
        const lifestyle = toLifestyleVector(row);
        const percentage = matchPercentage(mine, lifestyle);
        const distanceKm = Math.round(Number(row.distanceKm) * 10) / 10;

        const score =
          RANK_WEIGHTS.lifestyle * (percentage / 100) +
          RANK_WEIGHTS.budget *
            budgetOverlap(myProfile.budgetMin, myProfile.budgetMax, row.budgetMin, row.budgetMax) +
          RANK_WEIGHTS.proximity * proximity(Number(row.distanceKm));

        // The browser gets a band and an area name, never a pin or an exact
        // distance: both would let a stranger triangulate a home.
        const labels = describeProximity(myLocation, {
          lat: Number(row.lat),
          lng: Number(row.lng),
        });

        const candidate: DeckCandidate = {
          userId: row.id,
          displayName: row.displayName,
          avatarUrl: row.avatarUrl ?? "",
          bio: previewBio(row.bio),
          matchPercentage: percentage,
          areaLabel: labels.areaLabel,
          distanceBand: labels.distanceBand,
          budgetRange: { min: row.budgetMin, max: row.budgetMax },
          moveInDate: row.moveInDate.toISOString(),
          leaseMonths: row.leaseMonths,
          verificationStatus: row.verificationStatus,
          lifestyle,
          habits: describeLifestyle(lifestyle),
        };

        return { candidate, score, percentage, distanceKm };
      });

      // Stage 2 ordering happens here: SQL gave us a lifestyle-aware eligible
      // pool, the composite fit score decides the order, and ties fall back to
      // lifestyle match, distance, then name so the deck is deterministic.
      ranked.sort(
        (a, b) =>
          b.score - a.score ||
          b.percentage - a.percentage ||
          a.distanceKm - b.distanceKm ||
          a.candidate.displayName.localeCompare(b.candidate.displayName),
      );

      return {
        candidates: ranked.slice(0, limit).map((entry) => entry.candidate),
        disclaimer: DISCLAIMER,
      };
    },
  };
}
