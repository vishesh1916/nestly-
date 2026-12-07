"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { useRouter } from "next/navigation";
import {
  DISCOVERY_RADIUS_METERS,
  LIFESTYLE_DIMENSIONS,
  MIN_LEASE_OVERLAP_MONTHS,
  MOVE_IN_WINDOW_DAYS,
  type DeckCandidate,
  type DeckResponse,
  type SwipeResponse,
} from "@nestly/shared";
import { cn } from "@/lib/cn";
import { ApiError, apiFetch } from "@/lib/api";
import { formatBudgetRange, formatDate } from "@/lib/format";
import { Disclaimer } from "@/components/disclaimer";
import { Badge } from "@/components/ui/badge";
import { Branch } from "@/components/ui/branch";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ContourScore } from "@/components/ui/contour";
import { IndexTabs } from "@/components/ui/index-tabs";
import { MatchModal, type MatchInfo } from "./match-modal";

const DRAG_THRESHOLD = 90;
const EXIT_MS = 260;

function firstNameOf(candidate: DeckCandidate): string {
  return candidate.displayName.split(" ")[0] ?? candidate.displayName;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function StatRow({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div className="rule-dashed flex items-baseline justify-between gap-3 pt-2">
      <dt className="label-caps">{label}</dt>
      <dd className="text-right text-[13px] font-semibold">{value}</dd>
    </div>
  );
}

/** Desktop-only sidebar: why the cards are in this order, and how to drive them. */
function DeckAside(): JSX.Element {
  const radiusKm = Math.round(DISCOVERY_RADIUS_METERS / 1000);
  const steps = [
    {
      title: "1. Hard filters",
      body: `Budget overlap, a move-in date within ${MOVE_IN_WINDOW_DAYS} days and ${radiusKm} km of your pin. Smoking and pets are checked here too.`,
    },
    {
      title: "2. Fit score",
      body: "The eight living habits, weighted. Cleanliness and sleep schedule carry the most.",
    },
    {
      title: "3. Mutual likes",
      body: "A like stays private until they like you back. Only then does a chat open.",
    },
  ];

  return (
    <aside className="hidden lg:sticky lg:top-24 lg:block">
      <Card>
        <p className="label-caps text-forest-700">How this deck is ordered</p>
        <ol className="mt-3 space-y-3">
          {steps.map((step) => (
            <li key={step.title} className="text-[13px] leading-relaxed text-ink/65">
              <span className="block font-bold text-ink">{step.title}</span>
              {step.body}
            </li>
          ))}
        </ol>
      </Card>
      <Card className="mt-4">
        <p className="label-caps">Keyboard</p>
        <p className="mt-2 text-[13px] leading-relaxed text-ink/65">
          Left arrow passes, right arrow likes. Dragging the card does the same with a
          thumb.
        </p>
      </Card>
    </aside>
  );
}

export function DeckView(): JSX.Element {
  const router = useRouter();
  const [candidates, setCandidates] = useState<DeckCandidate[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [needsProfile, setNeedsProfile] = useState(false);
  const [swiping, setSwiping] = useState(false);
  const [exit, setExit] = useState<"left" | "right" | null>(null);
  const [match, setMatch] = useState<MatchInfo | null>(null);
  const [dragX, setDragX] = useState(0);
  const dragStart = useRef<number | null>(null);

  const loadDeck = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError(null);
    setNeedsProfile(false);
    try {
      const deck = await apiFetch<DeckResponse>("/discovery/deck?limit=25");
      setCandidates(deck.candidates);
      setIndex(0);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.replace("/auth");
        return;
      }
      if (caught instanceof ApiError && caught.status === 409) {
        setNeedsProfile(true);
      } else {
        setError(
          caught instanceof ApiError ? caught.message : "Could not load your deck",
        );
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadDeck();
  }, [loadDeck]);

  const current = candidates[index];

  const swipe = useCallback(
    async (direction: "LIKE" | "PASS"): Promise<void> => {
      const candidate = candidates[index];
      if (!candidate || swiping) return;

      setSwiping(true);
      setError(null);
      setExit(direction === "LIKE" ? "right" : "left");

      try {
        const result = await apiFetch<SwipeResponse>("/swipe", {
          method: "POST",
          body: JSON.stringify({
            targetUserId: candidate.userId,
            direction,
            idempotencyKey: crypto.randomUUID(),
          }),
        });

        await delay(EXIT_MS);

        if (result.matched) {
          setMatch({
            name: firstNameOf(candidate),
            avatarUrl: candidate.avatarUrl,
            score: result.compatibilityScore ?? candidate.matchPercentage,
          });
        }

        setIndex((previous) => previous + 1);
        setExit(null);
      } catch (caught) {
        setExit(null);
        setDragX(0);
        setError(caught instanceof ApiError ? caught.message : "Could not save that swipe");
      } finally {
        setSwiping(false);
        setDragX(0);
      }
    },
    [candidates, index, swiping],
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (match) return;
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        void swipe("PASS");
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        void swipe("LIKE");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [swipe, match]);

  function handlePointerDown(event: PointerEvent<HTMLDivElement>): void {
    if (swiping) return;
    dragStart.current = event.clientX;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>): void {
    if (dragStart.current === null) return;
    setDragX(event.clientX - dragStart.current);
  }

  function handlePointerUp(): void {
    if (dragStart.current === null) return;
    dragStart.current = null;
    const offset = dragX;
    setDragX(0);
    if (offset > DRAG_THRESHOLD) {
      void swipe("LIKE");
    } else if (offset < -DRAG_THRESHOLD) {
      void swipe("PASS");
    }
  }

  function closeMatch(): void {
    setMatch(null);
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="mb-3 h-8 w-40 animate-pulse rounded-lg bg-ink/10" />
        <div className="h-[430px] animate-pulse rounded-card border-2 border-ink/10 bg-card/70" />
      </div>
    );
  }

  if (needsProfile) {
    return (
      <Card className="mx-auto max-w-xl text-center">
        <p className="label-caps text-bloom-600">One step first</p>
        <h2 className="mt-1 font-display text-4xl leading-none">set your profile</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ink/65">
          Add your budget, dates, neighbourhood and living habits. Without a compatibility
          profile nobody can be matched with you.
        </p>
        <ButtonLink href="/onboarding" className="mt-4">
          Build my profile
        </ButtonLink>
      </Card>
    );
  }

  if (error && !current) {
    return (
      <Card className="mx-auto max-w-xl">
        <p className="label-caps text-bloom-600">Something went wrong</p>
        <p role="alert" className="mt-2 text-sm text-ink/75">
          {error}
        </p>
        <Button className="mt-4" onClick={() => void loadDeck()}>
          Try again
        </Button>
      </Card>
    );
  }

  if (!current) {
    return (
      <Card className="mx-auto max-w-xl text-center">
        <p className="label-caps text-forest-700">Deck finished</p>
        <h2 className="mt-1 font-display text-4xl leading-none">no more candidates</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ink/65">
          Everyone who fits your filters has been through the deck. The filters are strict
          on purpose:
        </p>
        <ul className="mx-auto mt-3 max-w-xs space-y-1 text-left text-[12px] leading-relaxed text-ink/60">
          <li>budget ranges overlap</li>
          <li>move-in dates within {MOVE_IN_WINDOW_DAYS} days of yours</li>
          <li>a lease of at least {MIN_LEASE_OVERLAP_MONTHS} months</li>
          <li>within {DISCOVERY_RADIUS_METERS / 1000} km of your pin</li>
          <li>smoking and pets agree both ways</li>
        </ul>
        <p className="mt-3 text-[12px] leading-relaxed text-ink/50">
          Widening your budget or dates is the quickest way to see more people.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <ButtonLink href="/onboarding" size="sm">
            Widen my filters
          </ButtonLink>
          <Button variant="secondary" size="sm" onClick={() => void loadDeck()}>
            Refresh deck
          </Button>
        </div>
      </Card>
    );
  }

  const upcoming = candidates
    .slice(index, index + 3)
    .map((candidate) => firstNameOf(candidate).toUpperCase());
  const tabLabels = upcoming.length > 0 ? upcoming : [firstNameOf(current).toUpperCase()];
  const dragRotation = Math.max(-14, Math.min(14, dragX / 18));

  const exitClass =
    exit === "right"
      ? "animate-card-out-right"
      : exit === "left"
        ? "animate-card-out-left"
        : "";

  return (
    <>
      <div className="mb-3 flex items-baseline justify-between lg:max-w-[27rem]">
        <div>
          <p className="label-caps text-forest-700">Living matches</p>
          <h1 className="mt-1 font-display text-4xl leading-none text-ink">your deck</h1>
        </div>
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/40">
          {index + 1} / {candidates.length}
        </p>
      </div>

      <div className="lg:grid lg:grid-cols-[minmax(0,27rem)_minmax(0,1fr)] lg:items-start lg:gap-12">
      <div>
      <IndexTabs items={tabLabels} />

      <div className="relative">
        <div
          key={current.userId}
          role="group"
          aria-label={`${current.displayName}, ${current.matchPercentage}% lifestyle fit`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            transform:
              exit || dragX === 0
                ? undefined
                : `translateX(${dragX}px) rotate(${dragRotation}deg)`,
            touchAction: "pan-y",
          }}
          className={cn(
            "paper-card relative cursor-grab overflow-hidden rounded-tl-none p-5 active:cursor-grabbing",
            exitClass,
            !exit && "animate-card-in",
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="label-caps">
                {current.verificationStatus === "ID_VERIFIED"
                  ? "ID verified"
                  : "Email verified"}
                {[current.areaLabel, current.distanceBand].filter(Boolean).length > 0 ? (
                  <>
                    {" · "}
                    {[current.areaLabel, current.distanceBand].filter(Boolean).join(" · ")}
                  </>
                ) : null}
              </p>
              <h2 className="mt-1 break-words font-display text-[2.7rem] uppercase leading-[0.9] text-ink">
                {firstNameOf(current)}
              </h2>
              <p className="mt-1 truncate text-[12px] font-semibold text-ink/45">
                {current.displayName}
              </p>
            </div>
            <ContourScore value={current.matchPercentage} />
          </div>

          <dl className="mt-4">
            <StatRow
              label="Budget"
              value={formatBudgetRange(current.budgetRange.min, current.budgetRange.max)}
            />
            <StatRow label="Move-in" value={formatDate(current.moveInDate)} />
            <StatRow label="Lease" value={`${current.leaseMonths} months`} />
          </dl>

          <p className="mt-3 min-h-[3.25rem] text-[13px] leading-relaxed text-ink/70">
            {current.bio || "No bio yet. Their fit answers are below."}
          </p>

          {current.habits.length > 0 ? (
            <>
              <p className="label-caps mt-2">Habits</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {current.habits.map((habit) => (
                  <Badge key={habit} tone="pink">
                    {habit}
                  </Badge>
                ))}
                <Badge tone="green">
                  {current.matchPercentage >= 80
                    ? "Strong fit"
                    : current.matchPercentage >= 60
                      ? "Good fit"
                      : "Worth a chat"}
                </Badge>
              </div>
            </>
          ) : null}

          {/* Their fit-test answers, so the decision is made on criteria. */}
          <p className="label-caps mt-3">Their fit answers</p>
          <dl className="mt-1.5 grid grid-cols-2 gap-x-4">
            {LIFESTYLE_DIMENSIONS.map((dimension) => {
              const value = current.lifestyle[dimension.key];
              return (
                <div
                  key={dimension.key}
                  className="flex items-baseline justify-between gap-2 border-b border-dashed border-ink/10 py-1"
                >
                  <dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink/45">
                    {dimension.label}
                  </dt>
                  <dd className="text-[11px] font-bold tabular-nums">
                    {typeof value === "number" ? `${value}/${dimension.max}` : "n/a"}
                  </dd>
                </div>
              );
            })}
          </dl>

          <Disclaimer className="mt-4" />
          <Branch className="pointer-events-none absolute -bottom-10 -right-8 h-32 w-32 opacity-25" />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-center gap-5">
        <Button
          size="circle"
          variant="secondary"
          disabled={swiping}
          onClick={() => void swipe("PASS")}
          aria-label="Pass on this profile"
          className="border-bloom-500 text-bloom-600"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </Button>
        <Button
          size="circle"
          variant="forest"
          disabled={swiping}
          onClick={() => void swipe("LIKE")}
          aria-label="Like this profile"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden="true">
            <path d="M12 20s-7-4.6-7-9.3A3.9 3.9 0 0 1 12 7.6 3.9 3.9 0 0 1 19 10.7C19 15.4 12 20 12 20Z" />
          </svg>
        </Button>
      </div>

      <p className="mt-2 text-center text-[10px] font-bold uppercase tracking-[0.14em] text-ink/40">
        ← pass · → like · drag the card
      </p>

      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-xl border-2 border-red-300 bg-red-50 px-3 py-2 text-center text-[12px] text-red-800"
        >
          {error}
        </p>
      ) : null}
      </div>

      <DeckAside />
      </div>

      <MatchModal match={match} onClose={closeMatch} />
    </>
  );
}
