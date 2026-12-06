"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  DISCLAIMER,
  LIFESTYLE_DIMENSIONS,
  type CompatibilityProfileDto,
  type ProfileResponse,
  type VerificationStatus,
} from "@nestly/shared";
import { ApiError, apiFetch } from "@/lib/api";
import { formatBudgetRange, formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IndexTabs } from "@/components/ui/index-tabs";

const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
  UNVERIFIED: "Email not verified",
  EMAIL_VERIFIED: "Email verified",
  ID_VERIFIED: "ID verified",
};

function dimensionValue(profile: CompatibilityProfileDto, key: string): number {
  const record = profile as unknown as Record<string, unknown>;
  const value = record[key];
  return typeof value === "number" ? value : 0;
}

export function ProfileView(): JSX.Element {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<ProfileResponse>("/profile/me")
      .then((result) => {
        if (active) {
          setProfile(result);
          setLoading(false);
        }
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          router.replace("/auth");
          return;
        }
        setError(caught instanceof ApiError ? caught.message : "Could not load your profile");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  async function handleLogout(): Promise<void> {
    setLoggingOut(true);
    try {
      await apiFetch<void>("/auth/logout", { method: "POST" });
    } catch {
      // Session may already be gone; send the user to sign-in regardless.
    } finally {
      router.replace("/auth");
    }
  }

  if (loading) {
    return (
      <div className="h-64 animate-pulse rounded-card border-2 border-ink/10 bg-card/70" />
    );
  }

  if (error || !profile) {
    return (
      <Card>
        <p role="alert" className="text-sm text-red-800">
          {error ?? "Profile unavailable."}
        </p>
      </Card>
    );
  }

  const { user, compatibility } = profile;

  return (
    <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] lg:items-start lg:gap-10 lg:space-y-0">
      <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-ink/15 bg-bloom-100 font-display text-2xl text-bloom-600">
            {user.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.avatarUrl}
                alt={`${user.displayName}'s profile photo`}
                className="h-full w-full object-cover"
              />
            ) : (
              user.displayName.slice(0, 1).toUpperCase()
            )}
          </div>
          <div>
            <p className="label-caps">
              {VERIFICATION_LABEL[user.verificationStatus]}
            </p>
            <h1 className="mt-1 font-display text-4xl leading-none text-ink">
              {user.displayName}
            </h1>
            <p className="mt-1 text-[12px] text-ink/50">{user.email}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Badge tone={user.verificationStatus === "UNVERIFIED" ? "pink" : "green"}>
          {VERIFICATION_LABEL[user.verificationStatus]}
        </Badge>
        {user.isAdmin ? <Badge>Admin</Badge> : null}
        {user.isPaused ? <Badge tone="outline">Paused</Badge> : null}
      </div>

      <div className="flex flex-wrap gap-2">
        <ButtonLink href="/discovery" size="sm">
          Find matches
        </ButtonLink>
        <ButtonLink href="/onboarding" variant="secondary" size="sm">
          Edit profile
        </ButtonLink>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void handleLogout()}
          disabled={loggingOut}
        >
          {loggingOut ? "Signing out…" : "Log out"}
        </Button>
      </div>

      </div>

      <div>
      <IndexTabs items={["Profile", "Lifestyle", "Safety"]} />

      <Card className="rounded-tl-none">
        <p className="label-caps text-forest-700">About you</p>
        <p className="mt-1.5 text-sm leading-relaxed text-ink/75">
          {user.bio ?? "No bio yet. Add a short, practical description of how you live."}
        </p>

        <div className="mt-5 flex items-center justify-between">
          <p className="label-caps">Compatibility profile</p>
          {compatibility ? (
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink/40">
              Updated {formatDate(compatibility.updatedAt)}
            </span>
          ) : null}
        </div>

        {compatibility ? (
          <>
            <dl className="mt-2">
              {[
                ["Budget", formatBudgetRange(compatibility.budgetMin, compatibility.budgetMax)],
                [
                  "Move-in",
                  `${formatDate(compatibility.moveInDate)} · ${compatibility.leaseMonths} months`,
                ],
                ["Smoking", compatibility.smoker ? "Smoker" : "Non-smoker"],
                ["Pets", compatibility.petsAllowed ? "Happy with pets" : "No pets"],
                [
                  "Neighbourhood",
                  compatibility.location
                    ? `${compatibility.location.lat.toFixed(4)}, ${compatibility.location.lng.toFixed(4)}`
                    : "Not set",
                ],
              ].map(([label, value]) => (
                <div key={label} className="rule-dashed flex justify-between gap-4 py-2">
                  <dt className="label-caps">{label}</dt>
                  <dd className="text-right text-[13px] font-semibold">{value}</dd>
                </div>
              ))}
            </dl>

            <p className="label-caps mt-5">Lifestyle</p>
            <ul className="mt-2 space-y-2">
              {LIFESTYLE_DIMENSIONS.map((dimension) => {
                const value = dimensionValue(compatibility, dimension.key);
                return (
                  <li key={dimension.key} className="flex items-center gap-3">
                    <span className="w-36 shrink-0 text-[11px] font-semibold text-ink/60">
                      {dimension.label}
                    </span>
                    <span className="flex flex-1 gap-1" aria-hidden="true">
                      {Array.from({ length: dimension.max }, (_, index) => (
                        <span
                          key={index}
                          className={`h-1.5 flex-1 rounded-full ${
                            index < value - dimension.min + 1
                              ? "bg-bloom-400"
                              : "bg-ink/10"
                          }`}
                        />
                      ))}
                    </span>
                    <span className="w-9 text-right text-[10px] font-bold text-ink/45">
                      {value}/{dimension.max}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <div className="mt-3">
            <p className="text-sm text-ink/65">
              You have not completed your compatibility profile yet, so you are not shown
              in anyone&apos;s deck.
            </p>
            <ButtonLink href="/onboarding" size="sm" className="mt-3">
              Complete onboarding
            </ButtonLink>
          </div>
        )}

        <p className="mt-5 rounded-xl border-2 border-ink/10 bg-paper/70 px-3 py-2 text-[10px] font-semibold uppercase leading-relaxed tracking-[0.1em] text-ink/45">
          {DISCLAIMER}
        </p>
      </Card>

      <Card>
        <p className="label-caps">Account & safety</p>
        <p className="mt-1.5 text-[13px] leading-relaxed text-ink/65">
          Reporting a member from a chat sends it to safety review. Blocking removes them
          from your deck in both directions, right away. Three open reports pause an
          account until a person has read them.
        </p>
      </Card>
      </div>
    </div>
  );
}
