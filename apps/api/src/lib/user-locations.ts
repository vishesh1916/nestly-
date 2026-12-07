import { Prisma, type PrismaClient } from "@prisma/client";
import type { GeoPoint } from "@nestly/shared";

/**
 * Reads pins for a handful of users.
 *
 * `User.location` is a PostGIS geography that Prisma cannot select, so every
 * surface that needs one reads it here. Callers only ever use the result to
 * compute a label on the server; coordinates never leave the API.
 */
export async function readUserLocations(
  prisma: PrismaClient,
  userIds: string[],
): Promise<Map<string, GeoPoint>> {
  const unique = [...new Set(userIds)];
  if (unique.length === 0) return new Map();

  const rows = await prisma.$queryRaw<Array<{ id: string; lat: number; lng: number }>>`
    SELECT
      id,
      ST_Y(location::geometry)::double precision AS lat,
      ST_X(location::geometry)::double precision AS lng
    FROM "User"
    WHERE id IN (${Prisma.join(unique.map((id) => Prisma.sql`${id}::uuid`))})
      AND location IS NOT NULL
  `;

  return new Map(rows.map((row) => [row.id, { lat: Number(row.lat), lng: Number(row.lng) }]));
}
