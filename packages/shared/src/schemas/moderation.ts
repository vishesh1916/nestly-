import { z } from "zod";

/**
 * Why a member can report another member. These are safety categories, not
 * matching data — a report never feeds the compatibility engine.
 */
export const REPORT_REASONS = [
  "harassment",
  "scam",
  "spam",
  "impersonation",
  "inappropriate",
  "other",
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  harassment: "Harassment or threats",
  scam: "Scam, deposit or rent fraud",
  spam: "Spam or advertising",
  impersonation: "Fake profile or impersonation",
  inappropriate: "Inappropriate messages",
  other: "Something else",
};

export const reportSchema = z
  .object({
    reportedId: z.string().uuid(),
    reason: z.enum(REPORT_REASONS),
    /** Optional context. Stored as plain text for the safety review. */
    details: z.string().trim().max(500).optional(),
  })
  .strict();

export type ReportInput = z.infer<typeof reportSchema>;

export interface ReportReceipt {
  reported: true;
}
