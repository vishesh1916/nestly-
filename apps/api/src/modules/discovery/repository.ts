import { Prisma, type PrismaClient } from "@prisma/client";
import {
  DISCOVERY_RADIUS_METERS,
  LIFESTYLE_DIMENSIONS,
  MATCH_WEIGHTS,
  MIN_LEASE_OVERLAP_MONTHS,
  MOVE_IN_WINDOW_DAYS,
} from "@nestly/shared";
import { getPrisma } from "../../lib/prisma";
import { readUserLocations } from "../../lib/user-locations";
import type { CandidateRow, DiscoveryRepository, MyProfileRow } from "./types";

/**
 * Weighted lifestyle gap used to order the eligible pool before the deck is
 * scored. Without it the 100-ish candidates fetched are the *nearest*, and a
 * strong match 20 km away is crowded out by mediocre ones next door. The
 * weights come from MATCH_WEIGHTS so this SQL cannot drift from the engine.
 */
const LIFESTYLE_GAP_SQL = Prisma.raw(
  LIFESTYLE_DIMENSIONS.map(
    (dimension) => `ABS(cp."${dimension.key}" - mine."${dimension.key}") * ${MATCH_WEIGHTS[dimension.key]}`,
  ).join(" + "),
);

export function createDiscoveryRepository(client?: PrismaClient): DiscoveryRepository {
  const db = (): Promise<PrismaClient> => (client ? Promise.resolve(client) : getPrisma());

  return {
    async findMyProfile(userId) {
      const prisma = await db();
      const profile = await prisma.compatibilityProfile.findUnique({
        where: { userId },
        select: {
          userId: true,
          budgetMin: true,
          budgetMax: true,
          cleanliness: true,
          sleepSchedule: true,
          guestFrequency: true,
          noiseTolerance: true,
          wfhDays: true,
          temperaturePref: true,
          cookingFrequency: true,
          sharedMeals: true,
        },
      });
      if (!profile) return null;
      // Only used to band distances, so read the pin after the Prisma select.
      const pins = await readUserLocations(prisma, [userId]);
      return { ...profile, location: pins.get(userId) ?? null } as MyProfileRow;
    },

    async findCandidates(userId, scanLimit) {
      const prisma = await db();

      /*
       * STAGE 1 — hard filters, all applied in Postgres so the API never
       * scores an ineligible candidate. `me`/`mine` are the viewer's own rows,
       * so every condition is scoped to the authenticated user.
       *
       * LEGAL: only budget, dates, distance and living-habit dealbreakers are
       * filtered. No protected characteristic is stored, so none can be used.
       */
      const rows = await prisma.$queryRaw<CandidateRow[]>`
        SELECT
          u.id,
          u."displayName",
          u.bio,
          u."avatarUrl",
          u."verificationStatus" AS "verificationStatus",
          cp."budgetMin" AS "budgetMin",
          cp."budgetMax" AS "budgetMax",
          cp."moveInDate" AS "moveInDate",
          cp."leaseMonths" AS "leaseMonths",
          cp.cleanliness,
          cp."sleepSchedule" AS "sleepSchedule",
          cp."guestFrequency" AS "guestFrequency",
          cp."noiseTolerance" AS "noiseTolerance",
          cp."wfhDays" AS "wfhDays",
          cp."temperaturePref" AS "temperaturePref",
          cp."cookingFrequency" AS "cookingFrequency",
          cp."sharedMeals" AS "sharedMeals",
          cp.smoker,
          cp."petsAllowed" AS "petsAllowed",
          ST_Y(u.location::geometry)::double precision AS "lat",
          ST_X(u.location::geometry)::double precision AS "lng",
          (ST_Distance(u.location, me.location) / 1000.0) AS "distanceKm"
        FROM "User" u
        JOIN "CompatibilityProfile" cp ON cp."userId" = u.id
        JOIN "User" me ON me.id = ${userId}::uuid
        JOIN "CompatibilityProfile" mine ON mine."userId" = me.id
        WHERE
          u.id <> me.id
          AND me.location IS NOT NULL
          AND u.location IS NOT NULL
          AND u."isPaused" = false
          AND u."verificationStatus" <> 'UNVERIFIED'
          AND ST_DWithin(u.location, me.location, ${DISCOVERY_RADIUS_METERS}::double precision)
          AND cp."budgetMax" >= mine."budgetMin"
          AND cp."budgetMin" <= mine."budgetMax"
          AND ABS(
                EXTRACT(EPOCH FROM (cp."moveInDate" - mine."moveInDate")) / 86400.0
              ) <= ${MOVE_IN_WINDOW_DAYS}::double precision
          AND LEAST(cp."leaseMonths", mine."leaseMonths") >= ${MIN_LEASE_OVERLAP_MONTHS}::integer
          /*
           * Smoking is a one-way dealbreaker: a non-smoker is never shown a
           * smoker, but a smoker is shown both. The previous polarity required
           * every candidate to be a non-smoker, which emptied the deck for
           * anyone who smokes (including two smokers who fit perfectly).
           */
          AND (mine.smoker OR cp.smoker = false)
          AND cp."petsAllowed" = mine."petsAllowed"
          AND NOT EXISTS (
            SELECT 1 FROM "Block" b
            WHERE (b."blockerId" = me.id AND b."blockedId" = u.id)
               OR (b."blockerId" = u.id AND b."blockedId" = me.id)
          )
          AND NOT EXISTS (
            SELECT 1 FROM "Swipe" s
            WHERE s."swiperId" = me.id AND s."swipedId" = u.id
          )
        ORDER BY (${LIFESTYLE_GAP_SQL}) ASC, ST_Distance(u.location, me.location) ASC
        LIMIT ${scanLimit}::integer
      `;

      return rows;
    },
  };
}
