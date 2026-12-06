"use client";

import { useRef, useState } from "react";
import {
  DISCLAIMER,
  LAUNCH_NEIGHBOURHOODS,
  LIFESTYLE_DIMENSIONS,
  type CompatibilityProfileDto,
  type GeoPoint,
  type SessionUser,
  type VerificationStatus,
} from "@nestly/shared";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { formatBudgetRange, formatDate } from "@/lib/format";

const TABS = [
  { id: "profile", label: "Profile" },
  { id: "lifestyle", label: "Lifestyle" },
  { id: "safety", label: "Safety" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const VERIFICATION_COPY: Record<VerificationStatus, string> = {
  UNVERIFIED: "Confirm your email before you appear in anyone's deck.",
  EMAIL_VERIFIED: "Confirmed. Your email is never shown to anyone you have not matched with.",
  ID_VERIFIED: "Confirmed and ID checked.",
};

function dimensionValue(profile: CompatibilityProfileDto, key: string): number {
  const record = profile as unknown as Record<string, unknown>;
  const value = record[key];
  return typeof value === "number" ? value : 0;
}

/** Nearest launch area to a pin, so a raw lat/lng reads as a place name. */
function nearbyArea(location: GeoPoint | null): string | null {
  if (!location) return null;
  const kmPerDegree = 111;
  let best: { label: string; km: number } | null = null;
  for (const area of LAUNCH_NEIGHBOURHOODS) {
    const latKm = (area.lat - location.lat) * kmPerDegree;
    const lngKm =
      (area.lng - location.lng) *
      kmPerDegree *
      Math.cos((location.lat * Math.PI) / 180);
    const km = Math.hypot(latKm, lngKm);
    if (!best || km < best.km) best = { label: `${area.name}, ${area.city}`, km };
  }
  if (!best) return null;
  return best.km <= 2
    ? `${best.label}, about ${best.km.toFixed(1)} km from your pin`
    : `${best.label} is the closest listed area, ${Math.round(best.km)} km away`;
}

export function ProfileTabs({
  user,
  compatibility,
}: {
  user: SessionUser;
  compatibility: CompatibilityProfileDto | null;
}): JSX.Element {
  const [active, setActive] = useState<TabId>("profile");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number): void {
    const last = TABS.length - 1;
    const destinations: Record<string, number> = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    };
    const next = destinations[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(TABS[next].id);
    tabRefs.current[next]?.focus();
  }

  const area = nearbyArea(compatibility?.location ?? user.location);

  return (
    <div>
      <div role="tablist" aria-label="Profile sections" className="flex items-end gap-1.5 px-1">
        {TABS.map((tab, index) => {
          const selected = active === tab.id;
          return (
            <button
              key={tab.id}
              ref={(element) => {
                tabRefs.current[index] = element;
              }}
              role="tab"
              type="button"
              id={`profile-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`profile-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(tab.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={cn(
                "min-w-0 flex-1 truncate rounded-t-xl border-2 border-b-0 px-1 text-center text-[9px] font-bold uppercase tracking-[0.06em] transition-colors sm:px-2 sm:text-[10px] sm:tracking-[0.16em]",
                selected
                  ? "border-ink/15 bg-card pb-1.5 pt-2 text-ink"
                  : "border-ink/10 bg-paperDeep/80 pb-1 pt-1.5 text-ink/45 hover:text-ink/70",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`profile-panel-${active}`}
        aria-labelledby={`profile-tab-${active}`}
        className="paper-card rounded-tl-none p-5 sm:p-6"
      >
        {active === "profile" ? (
          <ProfilePanel user={user} compatibility={compatibility} area={area} />
        ) : null}
        {active === "lifestyle" ? <LifestylePanel compatibility={compatibility} /> : null}
        {active === "safety" ? <SafetyPanel user={user} /> : null}
      </div>
    </div>
  );
}

function ProfilePanel({
  user,
  compatibility,
  area,
}: {
  user: SessionUser;
  compatibility: CompatibilityProfileDto | null;
  area: string | null;
}): JSX.Element {
  return (
    <>
      <p className="label-caps text-forest-700">About you</p>
      <p className="mt-1.5 text-sm leading-relaxed text-ink/75">
        {user.bio ?? "No bio yet. Add a short, practical description of how you live."}
      </p>

      <div className="mt-5 flex items-center justify-between">
        <p className="label-caps">The basics</p>
        {compatibility ? (
          <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink/40">
            Updated {formatDate(compatibility.updatedAt)}
          </span>
        ) : null}
      </div>

      {compatibility ? (
        <dl className="mt-2">
          {[
            ["Budget", formatBudgetRange(compatibility.budgetMin, compatibility.budgetMax)],
            [
              "Move-in",
              `${formatDate(compatibility.moveInDate)} · ${compatibility.leaseMonths} months`,
            ],
            ["Area", area ?? "Not set"],
            ["Smoking", compatibility.smoker ? "I smoke" : "Non-smoker"],
            ["Pets", compatibility.petsAllowed ? "Fine with pets" : "No pets at home"],
          ].map(([label, value]) => (
            <div key={label} className="rule-dashed flex justify-between gap-4 py-2">
              <dt className="label-caps">{label}</dt>
              <dd className="text-right text-[13px] font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <div className="mt-3">
          <p className="text-sm text-ink/65">
            You have not completed your compatibility profile yet, so you are not shown in
            anyone&apos;s deck.
          </p>
          <ButtonLink href="/onboarding" size="sm" className="mt-3">
            Complete onboarding
          </ButtonLink>
        </div>
      )}

      <p className="mt-5 rounded-xl border-2 border-ink/10 bg-paper/70 px-3 py-2 text-[10px] font-semibold uppercase leading-relaxed tracking-[0.1em] text-ink/45">
        {DISCLAIMER}
      </p>
    </>
  );
}

function LifestylePanel({
  compatibility,
}: {
  compatibility: CompatibilityProfileDto | null;
}): JSX.Element {
  if (!compatibility) {
    return (
      <>
        <p className="label-caps text-forest-700">Nothing to show yet</p>
        <p className="mt-1.5 text-sm leading-relaxed text-ink/70">
          Your eight living habits come from the fit test. Answer it once and this page
          fills in.
        </p>
        <ButtonLink href="/onboarding" size="sm" className="mt-4">
          Take the fit test
        </ButtonLink>
      </>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div>
          <p className="label-caps text-forest-700">How you live</p>
          <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-ink/60">
            The eight answers every match is scored on. Nothing else is compared.
          </p>
        </div>
        <ButtonLink href="/onboarding" variant="secondary" size="sm" className="shrink-0">
          Edit answers
        </ButtonLink>
      </div>

      <ul className="mt-4 space-y-3.5">
        {LIFESTYLE_DIMENSIONS.map((dimension) => {
          const value = dimensionValue(compatibility, dimension.key);
          const span = dimension.max - dimension.min;
          const fraction = span > 0 ? (value - dimension.min) / span : 0;
          return (
            <li key={dimension.key}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[12px] font-bold text-ink/80">{dimension.label}</span>
                <span className="text-[11px] font-bold tabular-nums text-ink/45">
                  {value}/{dimension.max}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink/10">
                <div
                  className="h-full rounded-full bg-bloom-400"
                  style={{ width: `${Math.max(4, Math.round(fraction * 100))}%` }}
                />
              </div>
              <div className="mt-1 flex justify-between text-[9px] font-bold uppercase tracking-[0.1em] text-ink/35">
                <span>{dimension.lowLabel}</span>
                <span>{dimension.highLabel}</span>
              </div>
            </li>
          );
        })}
      </ul>

      <p className="label-caps mt-6">Dealbreakers</p>
      <dl className="mt-2">
        {[
          ["Smoking", compatibility.smoker ? "I smoke" : "Non-smoker"],
          ["Pets", compatibility.petsAllowed ? "Fine with pets" : "No pets at home"],
        ].map(([label, value]) => (
          <div key={label} className="rule-dashed flex justify-between gap-4 py-2">
            <dt className="label-caps">{label}</dt>
            <dd className="text-[13px] font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[11px] leading-relaxed text-ink/50">
        Non-smokers are never shown a smoker. Pets has to agree in both directions.
      </p>
    </>
  );
}

function SafetyPanel({ user }: { user: SessionUser }): JSX.Element {
  const items = [
    {
      title: "Email verification",
      body: VERIFICATION_COPY[user.verificationStatus],
      state: user.verificationStatus === "UNVERIFIED" ? "Not confirmed" : "Confirmed",
    },
    {
      title: "Blocking",
      body: "Blocking is instant and mutual: you disappear from each other's decks and neither can reopen a chat.",
      state: "Always on",
    },
    {
      title: "Reporting",
      body: "A report from a chat reaches safety review with the reason you picked. Three open reports pause the account until a person has read them.",
      state: "Reviewed by a person",
    },
    {
      title: "Messages",
      body: "Chats are encrypted in transit and at rest. We do not claim end-to-end encryption until it ships.",
      state: "In transit and at rest",
    },
    {
      title: "What is never asked",
      body: "No ID, no caste, religion, language, diet or income. Only living habits, budget, dates and a location pin accurate to your area.",
      state: "Never",
    },
  ];

  return (
    <>
      <p className="label-caps text-forest-700">Safety</p>
      <p className="mt-1.5 max-w-lg text-[13px] leading-relaxed text-ink/60">
        What is built and running today. No feature listed here is a promise about the
        future.
      </p>

      <ul className="mt-4">
        {items.map((item) => (
          <li key={item.title} className="flex gap-4 border-b border-ink/10 py-3">
            <div className="min-w-0 flex-1">
              <h3 className="text-[12px] font-bold uppercase tracking-[0.08em]">
                {item.title}
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-ink/65">{item.body}</p>
            </div>
            <span className="w-28 shrink-0 text-right text-[10px] font-bold uppercase leading-relaxed tracking-[0.08em] text-forest-700">
              {item.state}
            </span>
          </li>
        ))}
      </ul>

      {user.isPaused ? (
        <p className="mt-4 rounded-xl border-2 border-bloom-300 bg-bloom-100 px-3 py-2 text-[12px] text-ink/75">
          This account is paused while safety review reads the reports on it. You will not
          appear in decks until it is cleared.
        </p>
      ) : null}
    </>
  );
}
