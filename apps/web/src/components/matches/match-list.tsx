"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { MatchSummary } from "@nestly/shared";
import { ApiError, apiFetch } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Disclaimer } from "@/components/disclaimer";

interface MatchesResponse {
  matches: MatchSummary[];
  disclaimer: string;
}

export function MatchList(): JSX.Element {
  const router = useRouter();
  const [matches, setMatches] = useState<MatchSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<MatchesResponse>("/matches")
      .then((result) => {
        if (active) setMatches(result.matches);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          router.replace("/auth");
          return;
        }
        setError(caught instanceof ApiError ? caught.message : "Could not load your matches");
        setMatches([]);
      });
    return () => {
      active = false;
    };
  }, [router]);

  if (matches === null) {
    return (
      <div className="mx-auto h-40 max-w-xl animate-pulse rounded-card border-2 border-ink/10 bg-card/70" />
    );
  }

  if (error) {
    return (
      <Card className="mx-auto max-w-xl">
        <p role="alert" className="text-sm text-red-800">
          {error}
        </p>
      </Card>
    );
  }

  if (matches.length === 0) {
    return (
      <Card className="mx-auto max-w-xl text-center">
        <p className="label-caps text-forest-700">Nothing yet</p>
        <h2 className="mt-1 font-display text-4xl leading-none">no matches yet</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ink/65">
          A match happens when you both swipe right. Head to your deck and say yes to
          people whose habits fit yours.
        </p>
        <ButtonLink href="/discovery" className="mt-4">
          Open the deck
        </ButtonLink>
      </Card>
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-2 md:gap-4">
      {matches.map((match) => (
        <Link
          key={match.id}
          href={`/matches/${match.id}`}
          className="paper-card block p-4 transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-forest-400/50"
        >
          <div className="flex items-center gap-3">
            <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-ink/15 bg-bloom-100">
              {match.counterpart.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={match.counterpart.avatarUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-display text-lg text-bloom-600">
                  {match.counterpart.displayName.slice(0, 1).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate font-display text-2xl leading-none">
                  {match.counterpart.displayName.split(" ")[0]}
                </p>
                {match.unreadCount > 0 ? (
                  <span
                    aria-label={`${match.unreadCount} unread messages`}
                    className="grid h-6 min-w-6 shrink-0 place-items-center rounded-full border-2 border-ink bg-bloom-400 px-1.5 text-[11px] font-bold text-ink"
                  >
                    {match.unreadCount > 9 ? "9+" : match.unreadCount}
                  </span>
                ) : (
                  <Badge tone="pink">{Math.round(match.compatibilityScore)}% fit</Badge>
                )}
              </div>
              <p className="mt-1 truncate text-[12px] text-ink/55">
                {match.counterpart.budgetMin !== null && match.counterpart.budgetMax !== null
                  ? `₹${match.counterpart.budgetMin.toLocaleString("en-IN")} – ₹${match.counterpart.budgetMax.toLocaleString("en-IN")} / month`
                  : "Budget not shared"}
              </p>
              {match.counterpart.areaLabel || match.counterpart.distanceBand ? (
                <p className="mt-0.5 truncate text-[11px] font-medium text-ink/45">
                  {[match.counterpart.areaLabel, match.counterpart.distanceBand]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              ) : null}
              <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-ink/35">
                {match.lastMessageAt
                  ? `Last message ${formatDate(match.lastMessageAt)}`
                  : `Matched ${formatDate(match.matchedAt)}`}
              </p>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border-2 border-dashed border-ink/15 bg-paper/60 px-3 py-2">
            <p className="truncate text-[12px] font-medium text-ink/60">
              {match.lastMessagePreview ?? "You both swiped right. Say hello."}
            </p>
            <Badge tone="green" className="shrink-0">
              Open chat
            </Badge>
          </div>
        </Link>
      ))}

      <Disclaimer className="md:col-span-2" />
    </div>
  );
}
