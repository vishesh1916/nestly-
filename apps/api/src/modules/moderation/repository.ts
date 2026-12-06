import type { PrismaClient } from "@prisma/client";
import type { ReportInput, ReportReason } from "@nestly/shared";
import { getPrisma } from "../../lib/prisma";

export interface BlockedUser {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  blockedAt: Date;
}

/** One report as the reporter sees it. */
export interface ReportSummary {
  id: string;
  reported: { userId: string; displayName: string };
  reason: ReportReason;
  details: string | null;
  status: string;
  createdAt: Date;
}

export interface ModerationRepository {
  userExists(userId: string): Promise<boolean>;
  block(blockerId: string, blockedId: string): Promise<void>;
  unblock(blockerId: string, blockedId: string): Promise<void>;
  list(blockerId: string): Promise<BlockedUser[]>;

  /** True when this member already has a pending report against that member. */
  reportExists(reporterId: string, reportedId: string): Promise<boolean>;
  createReport(reporterId: string, input: ReportInput): Promise<{ id: string }>;
  /** How many reports are still awaiting a safety decision against a member. */
  countPendingReports(reportedId: string): Promise<number>;
  /** Auto-pause: hide the account from every deck until a human reviews it. */
  pauseUser(userId: string): Promise<void>;
  /** Closes the pending reports once the auto-pause has been applied. */
  resolvePendingReports(reportedId: string): Promise<void>;
  listReportsMade(reporterId: string): Promise<ReportSummary[]>;
}

export function createModerationRepository(client?: PrismaClient): ModerationRepository {
  const db = (): Promise<PrismaClient> => (client ? Promise.resolve(client) : getPrisma());

  return {
    async userExists(userId) {
      const prisma = await db();
      const row = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
      return row !== null;
    },

    async block(blockerId, blockedId) {
      const prisma = await db();
      await prisma.block.upsert({
        where: { blockerId_blockedId: { blockerId, blockedId } },
        create: { blockerId, blockedId },
        update: {},
      });
    },

    async unblock(blockerId, blockedId) {
      const prisma = await db();
      await prisma.block.deleteMany({ where: { blockerId, blockedId } });
    },

    async list(blockerId) {
      const prisma = await db();
      const rows = await prisma.block.findMany({
        where: { blockerId },
        orderBy: { createdAt: "desc" },
        select: {
          createdAt: true,
          blocked: { select: { id: true, displayName: true, avatarUrl: true } },
        },
      });
      return rows.map((row) => ({
        userId: row.blocked.id,
        displayName: row.blocked.displayName,
        avatarUrl: row.blocked.avatarUrl,
        blockedAt: row.createdAt,
      }));
    },

    async reportExists(reporterId, reportedId) {
      const prisma = await db();
      const row = await prisma.report.findFirst({
        where: { reporterId, reportedId, status: "pending" },
        select: { id: true },
      });
      return row !== null;
    },

    async createReport(reporterId, input) {
      const prisma = await db();
      return prisma.report.create({
        data: {
          reporterId,
          reportedId: input.reportedId,
          reason: input.reason,
          details: input.details && input.details.length > 0 ? input.details : null,
        },
        select: { id: true },
      });
    },

    async countPendingReports(reportedId) {
      const prisma = await db();
      return prisma.report.count({ where: { reportedId, status: "pending" } });
    },

    async pauseUser(userId) {
      const prisma = await db();
      await prisma.user.update({ where: { id: userId }, data: { isPaused: true } });
    },

    async resolvePendingReports(reportedId) {
      const prisma = await db();
      await prisma.report.updateMany({
        where: { reportedId, status: "pending" },
        data: { status: "actioned" },
      });
    },

    async listReportsMade(reporterId) {
      const prisma = await db();
      const rows = await prisma.report.findMany({
        where: { reporterId },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          reason: true,
          details: true,
          status: true,
          createdAt: true,
          reported: { select: { id: true, displayName: true } },
        },
      });
      return rows.map((row) => ({
        id: row.id,
        reported: { userId: row.reported.id, displayName: row.reported.displayName },
        reason: row.reason as ReportReason,
        details: row.details,
        status: row.status,
        createdAt: row.createdAt,
      }));
    },
  };
}
