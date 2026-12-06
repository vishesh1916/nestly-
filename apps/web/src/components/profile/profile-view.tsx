"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { ProfileResponse, VerificationStatus } from "@nestly/shared";
import { ApiError, apiFetch } from "@/lib/api";
import { useSession } from "@/lib/session-context";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProfileTabs } from "./profile-tabs";

const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
  UNVERIFIED: "Email not verified",
  EMAIL_VERIFIED: "Email verified",
  ID_VERIFIED: "ID verified",
};

export function ProfileView(): JSX.Element {
  const router = useRouter();
  const { clearSession } = useSession();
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
      clearSession();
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
      <Card className="mx-auto max-w-xl">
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
            <div className="min-w-0">
              <p className="label-caps">{VERIFICATION_LABEL[user.verificationStatus]}</p>
              <h1 className="mt-1 break-words font-display text-4xl leading-none text-ink">
                {user.displayName}
              </h1>
              <p className="mt-1 break-words text-[12px] text-ink/50">{user.email}</p>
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

      <ProfileTabs user={user} compatibility={compatibility} />
    </div>
  );
}
