import type { PrismaClient } from "@prisma/client";
import type { CompatibilityProfileInput, GeoPoint, VerificationStatus } from "@nestly/shared";
import { getPrisma } from "../../lib/prisma";
import type { UserRecord } from "../auth/types";

export interface StoredProfileRow {
  userId: string;
  budgetMin: number;
  budgetMax: number;
  moveInDate: Date;
  leaseMonths: number;
  cleanliness: number;
  sleepSchedule: number;
  guestFrequency: number;
  noiseTolerance: number;
  wfhDays: number;
  temperaturePref: number;
  cookingFrequency: number;
  sharedMeals: number;
  smoker: boolean;
  petsAllowed: boolean;
  updatedAt: Date;
}

export interface ProfileRepository {
  findUser(userId: string): Promise<UserRecord | null>;
  findProfile(userId: string): Promise<StoredProfileRow | null>;
  /** Upserts the profile and writes User.location in one transaction. */
  saveProfile(userId: string, input: CompatibilityProfileInput): Promise<void>;
  updateBasics(
    userId: string,
    data: { displayName?: string; bio?: string | null },
  ): Promise<void>;
  setAvatarUrl(userId: string, avatarUrl: string): Promise<void>;
  setLocation(userId: string, point: GeoPoint): Promise<void>;
  hasProfile(userId: string): Promise<boolean>;
}

const userSelect = {
  id: true,
  email: true,
  displayName: true,
  bio: true,
  avatarUrl: true,
  verificationStatus: true,
  isAdmin: true,
  isPaused: true,
  createdAt: true,
} as const;

type UserRow = {
  id: string;
  email: string | null;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  verificationStatus: VerificationStatus;
  isAdmin: boolean;
  isPaused: boolean;
  createdAt: Date;
};

const profileSelect = {
  userId: true,
  budgetMin: true,
  budgetMax: true,
  moveInDate: true,
  leaseMonths: true,
  cleanliness: true,
  sleepSchedule: true,
  guestFrequency: true,
  noiseTolerance: true,
  wfhDays: true,
  temperaturePref: true,
  cookingFrequency: true,
  sharedMeals: true,
  smoker: true,
  petsAllowed: true,
  updatedAt: true,
} as const;

export function createProfileRepository(client?: PrismaClient): ProfileRepository {
  const db = (): Promise<PrismaClient> => (client ? Promise.resolve(client) : getPrisma());

  /** location is PostGIS-only; read it separately with raw SQL. */
  async function readLocation(prisma: PrismaClient, userId: string): Promise<GeoPoint | null> {
    const rows = await prisma.$queryRaw<Array<{ lat: number | null; lng: number | null }>>`
      SELECT ST_Y(location::geometry)::double precision AS lat,
             ST_X(location::geometry)::double precision AS lng
      FROM "User"
      WHERE id = ${userId}::uuid
    `;
    const row = rows[0];
    if (!row || row.lat === null || row.lng === null) return null;
    return { lat: Number(row.lat), lng: Number(row.lng) };
  }

  return {
    async findUser(userId) {
      const prisma = await db();
      const row: UserRow | null = await prisma.user.findUnique({
        where: { id: userId },
        select: userSelect,
      });
      if (!row) return null;
      return { ...row, location: await readLocation(prisma, userId) };
    },

    async findProfile(userId) {
      const prisma = await db();
      const row = await prisma.compatibilityProfile.findUnique({
        where: { userId },
        select: profileSelect,
      });
      return row ?? null;
    },

    async saveProfile(userId, input) {
      const prisma = await db();
      const data = {
        budgetMin: input.budgetMin,
        budgetMax: input.budgetMax,
        moveInDate: input.moveInDate,
        leaseMonths: input.leaseMonths,
        cleanliness: input.cleanliness,
        sleepSchedule: input.sleepSchedule,
        guestFrequency: input.guestFrequency,
        noiseTolerance: input.noiseTolerance,
        wfhDays: input.wfhDays,
        temperaturePref: input.temperaturePref,
        cookingFrequency: input.cookingFrequency,
        sharedMeals: input.sharedMeals,
        smoker: input.smoker,
        petsAllowed: input.petsAllowed,
      };

      await prisma.$transaction(async (tx) => {
        await tx.compatibilityProfile.upsert({
          where: { userId },
          create: { userId, ...data },
          update: data,
        });
        await tx.$executeRaw`
          UPDATE "User"
          SET location = ST_SetSRID(ST_MakePoint(${input.location.lng}, ${input.location.lat}), 4326)::geography,
              "updatedAt" = now()
          WHERE id = ${userId}::uuid
        `;
      });
    },

    async updateBasics(userId, data) {
      const prisma = await db();
      await prisma.user.update({
        where: { id: userId },
        data: {
          ...(data.displayName !== undefined ? { displayName: data.displayName } : {}),
          ...(data.bio !== undefined ? { bio: data.bio } : {}),
        },
      });
    },

    async setAvatarUrl(userId, avatarUrl) {
      const prisma = await db();
      await prisma.user.update({ where: { id: userId }, data: { avatarUrl } });
    },

    async setLocation(userId, point) {
      const prisma = await db();
      await prisma.$executeRaw`
        UPDATE "User"
        SET location = ST_SetSRID(ST_MakePoint(${point.lng}, ${point.lat}), 4326)::geography,
            "updatedAt" = now()
        WHERE id = ${userId}::uuid
      `;
    },

    async hasProfile(userId) {
      const prisma = await db();
      const row = await prisma.compatibilityProfile.findUnique({
        where: { userId },
        select: { userId: true },
      });
      return row !== null;
    },
  };
}
