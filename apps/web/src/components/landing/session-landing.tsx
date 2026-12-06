"use client";

import Link from "next/link";
import {
  DISCOVERY_RADIUS_METERS,
  LAUNCH_MARKET,
  type VerificationStatus,
} from "@nestly/shared";
import { useSession } from "@/lib/session-context";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import { StickerBadge } from "@/components/ui/sticker";

const NAV_LINK =
  "hidden text-[11px] font-bold uppercase tracking-[0.18em] text-ink/60 hover:text-ink sm:block";

const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
  UNVERIFIED: "Email not verified",
  EMAIL_VERIFIED: "Email verified",
  ID_VERIFIED: "ID verified",
};

function firstName(displayName: string): string {
  return displayName.trim().split(/\s+/)[0] || "there";
}

/** Header actions switch from sign-up to the member's own shortcuts. */
export function LandingHeaderActions(): JSX.Element {
  const { status, user, profileComplete } = useSession();
  const member = status === "authenticated" && user ? user : null;

  return (
    <nav className="flex items-center gap-3 sm:gap-6">
      <Link href="#how" className={NAV_LINK}>
        How it works
      </Link>
      <Link href="#rules" className={NAV_LINK}>
        House rules
      </Link>

      {status === "loading" ? (
        <span
          aria-hidden
          className="h-9 w-28 animate-pulse rounded-full border-2 border-ink/10 bg-ink/5"
        />
      ) : member ? (
        <>
          <Link href="/matches" className={NAV_LINK}>
            Matches
          </Link>
          <Link
            href="/profile"
            aria-label="Your profile"
            className="flex items-center gap-2 rounded-full border-2 border-ink/15 py-0.5 pl-0.5 pr-2 hover:border-ink/40"
          >
            <span className="grid h-8 w-8 place-items-center overflow-hidden rounded-full bg-bloom-100 text-[12px] font-bold text-bloom-600">
              {member.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={member.avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                member.displayName.slice(0, 1).toUpperCase()
              )}
            </span>
            <span className="hidden max-w-24 truncate text-[11px] font-bold uppercase tracking-[0.12em] text-ink/60 sm:block">
              {firstName(member.displayName)}
            </span>
          </Link>
          <ButtonLink href={profileComplete ? "/discovery" : "/onboarding"} size="sm">
            {profileComplete ? "Open deck" : "Finish profile"}
          </ButtonLink>
        </>
      ) : (
        <ButtonLink href="/auth" size="sm">
          Create profile
        </ButtonLink>
      )}
    </nav>
  );
}

/** Hero copy: marketing for guests, a status summary for signed-in members. */
export function LandingHero(): JSX.Element {
  const { status, user, profileComplete } = useSession();
  const member = status === "authenticated" && user ? user : null;

  if (member) {
    const name = firstName(member.displayName);
    return (
      <Reveal>
        <p className="label-caps text-forest-700">Welcome back</p>
        <h1 className="mt-3 font-display text-[2.65rem] leading-[0.98] text-ink sm:text-6xl lg:text-7xl">
          hey {name.toLowerCase()},
          <br />
          <span className="text-bloom-500">
            {profileComplete ? "your deck" : "one step"}
          </span>{" "}
          {profileComplete ? "is ready" : "to go"}
        </h1>
        <p className="mt-5 max-w-md text-[15px] leading-relaxed text-ink/70 lg:max-w-lg lg:text-base">
          {profileComplete
            ? "Your profile is live and people whose budget, area and habits fit yours are waiting. Keep the deck moving, or check who liked you back."
            : "Add your budget, dates and the eight living habits. It takes a few minutes and it is what every match is scored on."}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <ButtonLink href={profileComplete ? "/discovery" : "/onboarding"} size="lg">
            {profileComplete ? "Open the deck" : "Finish your profile"}
          </ButtonLink>
          <ButtonLink href="/matches" variant="secondary" size="lg">
            Your matches
          </ButtonLink>
          <ButtonLink href="/profile" variant="ghost" size="lg">
            View profile
          </ButtonLink>
        </div>
      </Reveal>
    );
  }

  const checking = status === "loading";

  return (
    <Reveal>
      <p className="label-caps text-forest-700">Flatmate finder · {LAUNCH_MARKET}</p>
      <h1 className="mt-3 font-display text-[2.65rem] leading-[0.98] text-ink sm:text-6xl lg:text-7xl">
        find a flatmate
        <br />
        <span className="text-bloom-500">who fits</span> how
        <br />
        you live
      </h1>
      <p className="mt-5 max-w-md text-[15px] leading-relaxed text-ink/70 lg:max-w-lg lg:text-base">
        You see people whose budget, move-in date and area already line up with yours,
        ranked on how you actually keep a flat: cleaning, sleep, guests, noise. A chat
        opens when you both swipe right.
      </p>
      {checking ? (
        <div className="mt-6 flex flex-wrap items-center gap-3" aria-hidden>
          <span className="h-12 w-44 animate-pulse rounded-full border-2 border-ink/10 bg-ink/5" />
          <span className="h-12 w-36 animate-pulse rounded-full border-2 border-ink/10 bg-ink/5" />
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <ButtonLink href="/auth" size="lg">
            Create your profile
          </ButtonLink>
          <ButtonLink href="#how" variant="secondary" size="lg">
            How it works
          </ButtonLink>
        </div>
      )}
    </Reveal>
  );
}

/** The paper card beside the hero: an account summary once signed in. */
export function LandingMemberCard(): JSX.Element {
  const { status, user, profileComplete } = useSession();
  const member = status === "authenticated" && user ? user : null;

  if (member) {
    const radiusKm = Math.round(DISCOVERY_RADIUS_METERS / 1000);
    return (
      <Reveal variant="tilt" className="lg:pl-4">
        <div className="paper-card mx-auto max-w-sm rotate-[-1.2deg] p-6 sm:max-w-md">
          <div className="flex items-center gap-4">
            <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-ink/15 bg-bloom-100 font-display text-2xl text-bloom-600">
              {member.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={member.avatarUrl}
                  alt={`${member.displayName}'s profile photo`}
                  className="h-full w-full object-cover"
                />
              ) : (
                member.displayName.slice(0, 1).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/45">
                Signed in
              </p>
              <p className="truncate font-display text-2xl leading-tight">
                {member.displayName}
              </p>
              <p className="truncate text-[11px] text-ink/50">{member.email}</p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5">
            <Badge tone={profileComplete ? "green" : "pink"}>
              {profileComplete ? "Profile live" : "Profile incomplete"}
            </Badge>
            <Badge tone="outline">{VERIFICATION_LABEL[member.verificationStatus]}</Badge>
          </div>

          <dl className="mt-5 grid grid-cols-3 gap-2 border-t-2 border-ink/10 pt-4 text-center">
            <div>
              <dt className="font-display text-2xl leading-none text-forest-700">
                {profileComplete ? "live" : "—"}
              </dt>
              <dd className="mt-1 text-[10px] font-bold uppercase tracking-[0.1em] text-ink/45">
                deck status
              </dd>
            </div>
            <div>
              <dt className="font-display text-2xl leading-none text-forest-700">
                {radiusKm} km
              </dt>
              <dd className="mt-1 text-[10px] font-bold uppercase tracking-[0.1em] text-ink/45">
                search radius
              </dd>
            </div>
            <div>
              <dt className="font-display text-2xl leading-none text-forest-700">8</dt>
              <dd className="mt-1 text-[10px] font-bold uppercase tracking-[0.1em] text-ink/45">
                living habits
              </dd>
            </div>
          </dl>

          <div className="mt-5 flex flex-col gap-2">
            <ButtonLink
              href={profileComplete ? "/discovery" : "/onboarding"}
              size="sm"
              className="w-full"
            >
              {profileComplete ? "Open the deck" : "Finish your profile"}
            </ButtonLink>
            <ButtonLink href="/profile" variant="secondary" size="sm" className="w-full">
              View your profile
            </ButtonLink>
          </div>
        </div>
      </Reveal>
    );
  }

  const radiusKm = Math.round(DISCOVERY_RADIUS_METERS / 1000);
  const facts = [
    [`${radiusKm} km`, "search radius"],
    ["8", "living habits"],
    ["0", "protected traits"],
  ];

  return (
    <Reveal variant="tilt" className="lg:pl-4">
      <div className="paper-card mx-auto max-w-sm rotate-[-1.2deg] p-6 sm:max-w-md">
        <div className="flex items-start gap-4">
          <StickerBadge className="h-20 w-20 shrink-0" />
          <p className="pt-1 text-[11px] font-semibold uppercase leading-relaxed tracking-[0.12em] text-ink/55">
            Living preferences only. No personality quiz, no protected characteristics,
            ever.
          </p>
        </div>
        <dl className="mt-5 grid grid-cols-3 gap-2 border-t-2 border-ink/10 pt-4 text-center">
          {facts.map(([value, label]) => (
            <div key={label}>
              <dt className="font-display text-2xl leading-none text-forest-700">
                {value}
              </dt>
              <dd className="mt-1 text-[10px] font-bold uppercase tracking-[0.1em] text-ink/45">
                {label}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Reveal>
  );
}

/** Footer sign-in link becomes the member's profile shortcut. */
export function LandingFooterAction(): JSX.Element {
  const { status } = useSession();
  if (status === "loading") {
    return <span className="text-ink/30">Account</span>;
  }
  return (
    <Link href={status === "authenticated" ? "/profile" : "/auth"} className="hover:text-ink">
      {status === "authenticated" ? "Your profile" : "Sign in"}
    </Link>
  );
}
