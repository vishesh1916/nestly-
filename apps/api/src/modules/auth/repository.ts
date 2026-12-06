import type { PrismaClient } from "@prisma/client";
import type { VerificationStatus } from "@nestly/shared";
import { getPrisma } from "../../lib/prisma";
import type { UserRecord, UserRepository } from "./types";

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

/**
 * `location` is a PostGIS Unsupported() column, so Prisma cannot select it.
 * The auth module never needs it; the profile module reads it with raw SQL.
 */
function toRecord(row: UserRow): UserRecord {
  return { ...row, location: null };
}

export function createUserRepository(client?: PrismaClient): UserRepository {
  const db = () => client ?? getPrisma();

  return {
    async findByEmail(email) {
      const prisma = await db();
      const row = await prisma.user.findUnique({
        where: { email },
        select: userSelect,
      });
      return row ? toRecord(row) : null;
    },

    async findById(id) {
      const prisma = await db();
      // One query answers both "who is this" and "is the profile complete",
      // so `/auth/me` needs no second round trip to the database.
      const row = await prisma.user.findUnique({
        where: { id },
        select: {
          ...userSelect,
          compatibility: { select: { userId: true } },
        },
      });
      if (!row) return null;
      return {
        ...toRecord(row),
        profileComplete: row.compatibility !== null,
      };
    },

    async createWithEmail({ email, displayName }) {
      const prisma = await db();
      const row = await prisma.user.create({
        data: { email, displayName },
        select: userSelect,
      });
      return toRecord(row);
    },

    async hasCompatibilityProfile(userId) {
      const prisma = await db();
      const profile = await prisma.compatibilityProfile.findUnique({
        where: { userId },
        select: { userId: true },
      });
      return profile !== null;
    },

    async markEmailVerified(userId) {
      const prisma = await db();
      await prisma.user.update({
        where: { id: userId },
        data: { verificationStatus: "EMAIL_VERIFIED" },
      });
    },
  };
}
