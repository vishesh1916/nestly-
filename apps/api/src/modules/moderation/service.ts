import { REPORTS_BEFORE_AUTO_PAUSE, type ReportInput } from "@nestly/shared";
import { errors } from "../../lib/errors";
import type { BlockedUser, ModerationRepository, ReportSummary } from "./repository";

export interface ModerationServiceDeps {
  repo: ModerationRepository;
}

export interface ModerationService {
  block(userId: string, blockedId: string): Promise<{ blocked: true }>;
  unblock(userId: string, blockedId: string): Promise<{ blocked: false }>;
  listBlocked(userId: string): Promise<{ blocked: BlockedUser[] }>;
  report(userId: string, input: ReportInput): Promise<{ reported: true }>;
  listReports(userId: string): Promise<{ reports: ReportSummary[] }>;
}

/**
 * Blocks are enforced at query time: the discovery hard filters exclude users
 * blocked in either direction, and swipes are refused against a blocked user.
 *
 * Reports are the other half of trust & safety. Each report is stored with the
 * reporter, the reported member and a reason; once REPORTS_BEFORE_AUTO_PAUSE
 * distinct pending reports land on one account, that account is paused, which
 * removes it from every deck (`User.isPaused` is a Stage 1 discovery filter).
 * The pause is reversible by a human, and the reports that triggered it are
 * closed as "actioned" so a single wave cannot pause the same account twice.
 */
export function createModerationService(deps: ModerationServiceDeps): ModerationService {
  return {
    async block(userId, blockedId) {
      if (userId === blockedId) {
        throw errors.validation("You cannot block yourself");
      }
      if (!(await deps.repo.userExists(blockedId))) {
        throw errors.notFound("That account no longer exists");
      }
      await deps.repo.block(userId, blockedId);
      return { blocked: true };
    },

    async unblock(userId, blockedId) {
      if (userId === blockedId) {
        throw errors.validation("You cannot unblock yourself");
      }
      await deps.repo.unblock(userId, blockedId);
      return { blocked: false };
    },

    async listBlocked(userId) {
      return { blocked: await deps.repo.list(userId) };
    },

    async report(userId, input) {
      if (userId === input.reportedId) {
        throw errors.validation("You cannot report yourself");
      }
      if (!(await deps.repo.userExists(input.reportedId))) {
        throw errors.notFound("That account no longer exists");
      }
      if (await deps.repo.reportExists(userId, input.reportedId)) {
        throw errors.conflict("You already have a report in review for this member");
      }

      await deps.repo.createReport(userId, input);

      const pending = await deps.repo.countPendingReports(input.reportedId);
      if (pending >= REPORTS_BEFORE_AUTO_PAUSE) {
        await deps.repo.pauseUser(input.reportedId);
        await deps.repo.resolvePendingReports(input.reportedId);
      }

      // The reporter is told their report was received — never whether it
      // tipped the account over the threshold.
      return { reported: true };
    },

    async listReports(userId) {
      return { reports: await deps.repo.listReportsMade(userId) };
    },
  };
}
