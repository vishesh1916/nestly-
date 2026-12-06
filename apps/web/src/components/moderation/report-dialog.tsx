"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  REPORT_REASONS,
  REPORT_REASON_LABELS,
  type ReportReason,
} from "@nestly/shared";
import { cn } from "@/lib/cn";
import { ApiError, apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface ReportTarget {
  userId: string;
  displayName: string;
}

/**
 * Safety report for a member you are talking to. The API stores it for review
 * and pauses the account automatically once enough distinct reports land — the
 * reporter is only ever told the report was received.
 */
export function ReportDialog({
  target,
  onClose,
}: {
  target: ReportTarget;
  onClose: () => void;
}): JSX.Element {
  const fieldsetId = useId();
  const firstOptionRef = useRef<HTMLInputElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    (sent ? closeRef.current : firstOptionRef.current)?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose, sent]);

  async function blockMember(): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      await apiFetch<{ blocked: boolean }>("/blocks", {
        method: "POST",
        body: JSON.stringify({ blockedId: target.userId }),
      });
      setBlocked(true);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not block that member");
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!reason) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch<{ reported: boolean }>("/reports", {
        method: "POST",
        body: JSON.stringify({
          reportedId: target.userId,
          reason,
          ...(details.trim() ? { details: details.trim() } : {}),
        }),
      });
      setSent(true);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not send that report");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/55 p-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-title"
    >
      <div className="paper-card animate-pop-in w-full max-w-md p-5 text-left">
        {sent ? (
          <>
            <p className="label-caps text-forest-700">Received</p>
            <h2 id="report-title" className="mt-1 font-display text-3xl leading-none">
              report sent
            </h2>
            <p className="mt-3 text-[13px] leading-relaxed text-ink/70">
              Thanks — this goes to safety review with the reason you picked. Accounts
              with repeated open reports are paused from the deck automatically while we
              look. We never tell the other member who reported them.
            </p>
            {blocked ? (
              <p className="mt-3 rounded-xl border-2 border-forest-300 bg-forest-100 px-3 py-2 text-[12px] leading-relaxed text-forest-800">
                Blocked. {target.displayName} can no longer appear in your deck or contact
                you.
              </p>
            ) : (
              <>
                <p className="mt-3 text-[12px] leading-relaxed text-ink/55">
                  Want them gone from your deck right now? Blocking works immediately, in
                  both directions.
                </p>
                <div className="mt-4 flex gap-2">
                  <Button
                    variant="secondary"
                    className="flex-1"
                    disabled={busy}
                    onClick={() => void blockMember()}
                  >
                    {busy ? "Blocking…" : `Block ${target.displayName.split(" ")[0]}`}
                  </Button>
                  <Button ref={closeRef} className="flex-1" onClick={onClose}>
                    Close
                  </Button>
                </div>
              </>
            )}

            {error ? (
              <p
                role="alert"
                className="mt-3 rounded-xl border-2 border-red-300 bg-red-50 px-3 py-2 text-[12px] text-red-800"
              >
                {error}
              </p>
            ) : null}

            {blocked ? (
              <Button ref={closeRef} className="mt-4 w-full" onClick={onClose}>
                Close
              </Button>
            ) : null}
          </>
        ) : (
          <form onSubmit={submit} noValidate>
            <p className="label-caps text-bloom-600">Safety</p>
            <h2 id="report-title" className="mt-1 font-display text-3xl leading-none">
              report {target.displayName.split(" ")[0]}
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-ink/65">
              Reports are private. Telling us what happened helps us act on the right
              thing.
            </p>

            <fieldset className="mt-4">
              <legend className={cn("label-caps", "mb-2")} id={fieldsetId}>
                Reason
              </legend>
              <div className="space-y-1.5">
                {REPORT_REASONS.map((option, index) => (
                  <label
                    key={option}
                    className={cn(
                      "flex cursor-pointer items-center gap-2.5 rounded-xl border-2 px-3 py-2 text-[13px]",
                      reason === option
                        ? "border-ink/40 bg-paper/70"
                        : "border-ink/10 hover:border-ink/25",
                    )}
                  >
                    <input
                      ref={index === 0 ? firstOptionRef : undefined}
                      type="radio"
                      name="report-reason"
                      value={option}
                      checked={reason === option}
                      onChange={() => setReason(option)}
                      className="h-4 w-4 accent-[#ec4b9b]"
                    />
                    {REPORT_REASON_LABELS[option]}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="mt-4">
              <Label htmlFor="report-details">What happened? (optional)</Label>
              <Textarea
                id="report-details"
                className="mt-1.5"
                rows={3}
                maxLength={500}
                placeholder="Keep it to facts — this is read by a person."
                value={details}
                onChange={(event) => setDetails(event.target.value)}
              />
            </div>

            {error ? (
              <p
                role="alert"
                className="mt-3 rounded-xl border-2 border-red-300 bg-red-50 px-3 py-2 text-[12px] text-red-800"
              >
                {error}
              </p>
            ) : null}

            <div className="mt-4 flex gap-2">
              <Button type="submit" disabled={busy || !reason} className="flex-1">
                {busy ? "Sending…" : "Send report"}
              </Button>
              <Button variant="secondary" onClick={onClose} disabled={busy}>
                Cancel
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
