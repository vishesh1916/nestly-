import { beforeEach, describe, expect, it } from "vitest";
import { AppError } from "../../lib/errors";
import { createModerationService, type ModerationService } from "./service";
import type { BlockedUser, ModerationRepository, ReportSummary } from "./repository";
import type { ReportInput } from "@nestly/shared";

interface FakeState {
  users: Set<string>;
  paused: Set<string>;
  reports: Array<{
    id: string;
    reporterId: string;
    reportedId: string;
    reason: string;
    details: string | null;
    status: string;
    createdAt: Date;
  }>;
}

function id(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

function createFakeRepository(): ModerationRepository & { state: FakeState } {
  const state: FakeState = {
    users: new Set([id(1), id(2), id(3), id(4), id(5)]),
    paused: new Set(),
    reports: [],
  };
  let counter = 0;

  return {
    state,
    async userExists(userId) {
      return state.users.has(userId);
    },
    async block() {
      throw new Error("not used");
    },
    async unblock() {
      throw new Error("not used");
    },
    async list(): Promise<BlockedUser[]> {
      return [];
    },
    async reportExists(reporterId, reportedId) {
      return state.reports.some(
        (report) =>
          report.reporterId === reporterId &&
          report.reportedId === reportedId &&
          report.status === "pending",
      );
    },
    async createReport(reporterId, input: ReportInput) {
      counter += 1;
      const report = {
        id: `report-${counter}`,
        reporterId,
        reportedId: input.reportedId,
        reason: input.reason,
        details: input.details ?? null,
        status: "pending",
        createdAt: new Date(),
      };
      state.reports.push(report);
      return { id: report.id };
    },
    async countPendingReports(reportedId) {
      return state.reports.filter(
        (report) => report.reportedId === reportedId && report.status === "pending",
      ).length;
    },
    async pauseUser(userId) {
      state.paused.add(userId);
    },
    async resolvePendingReports(reportedId) {
      for (const report of state.reports) {
        if (report.reportedId === reportedId && report.status === "pending") {
          report.status = "actioned";
        }
      }
    },
    async listReportsMade(reporterId): Promise<ReportSummary[]> {
      return state.reports
        .filter((report) => report.reporterId === reporterId)
        .map((report) => ({
          id: report.id,
          reported: { userId: report.reportedId, displayName: "Member" },
          reason: report.reason as ReportSummary["reason"],
          details: report.details,
          status: report.status,
          createdAt: report.createdAt,
        }));
    },
  };
}

describe("moderation service — reports and auto-pause", () => {
  let repo: ReturnType<typeof createFakeRepository>;
  let service: ModerationService;

  function report(reporterId: string, reportedId: string): Promise<{ reported: true }> {
    return service.report(reporterId, { reportedId, reason: "harassment" });
  }

  beforeEach(() => {
    repo = createFakeRepository();
    service = createModerationService({ repo });
  });

  it("stores a report against the reported member", async () => {
    await expect(report(id(1), id(2))).resolves.toEqual({ reported: true });
    expect(repo.state.reports).toHaveLength(1);
    expect(repo.state.reports[0]).toMatchObject({
      reporterId: id(1),
      reportedId: id(2),
      reason: "harassment",
      status: "pending",
    });
    expect(repo.state.paused.size).toBe(0);
  });

  it("refuses a report against yourself", async () => {
    await expect(report(id(1), id(1))).rejects.toBeInstanceOf(AppError);
    expect(repo.state.reports).toHaveLength(0);
  });

  it("refuses a report against an account that no longer exists", async () => {
    await expect(report(id(1), id(99))).rejects.toMatchObject({ statusCode: 404 });
  });

  it("refuses a second pending report from the same reporter", async () => {
    await report(id(1), id(2));
    await expect(report(id(1), id(2))).rejects.toMatchObject({ statusCode: 409 });
  });

  it("pauses the account on the third distinct report, then closes those reports", async () => {
    await report(id(1), id(2));
    await report(id(3), id(2));
    expect(repo.state.paused.has(id(2))).toBe(false);

    await report(id(4), id(2));

    expect(repo.state.paused.has(id(2))).toBe(true);
    expect(repo.state.reports.every((entry) => entry.status === "actioned")).toBe(true);
  });

  it("does not pause other accounts while auto-pausing one", async () => {
    await report(id(1), id(2));
    await report(id(3), id(2));
    await report(id(4), id(2));
    expect([...repo.state.paused]).toEqual([id(2)]);
  });

  it("lets a new wave of reports pause an account again after a review", async () => {
    for (const reporter of [id(1), id(3), id(4)]) {
      await service.report(reporter, { reportedId: id(2), reason: "scam" });
    }
    expect(repo.state.paused.has(id(2))).toBe(true);

    // Same reporter may file again once the earlier report was actioned.
    await expect(
      service.report(id(1), { reportedId: id(2), reason: "spam" }),
    ).resolves.toEqual({ reported: true });
  });

  it("lists the reports a member has made", async () => {
    await report(id(1), id(2));
    const { reports } = await service.listReports(id(1));
    expect(reports).toHaveLength(1);
    expect(reports[0]?.reported.userId).toBe(id(2));
    await expect(service.listReports(id(5))).resolves.toEqual({ reports: [] });
  });
});
