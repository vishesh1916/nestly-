-- Trust & safety: reports carry optional context from the reporter, and the
-- moderation inbox needs to look up reports by author.
ALTER TABLE "Report" ADD COLUMN "details" TEXT;

CREATE INDEX "Report_reporterId_idx" ON "Report"("reporterId");
