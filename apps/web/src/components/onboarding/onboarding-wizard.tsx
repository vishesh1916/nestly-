"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  BIO_WARNING,
  MAX_BIO_LENGTH,
  PROFILE_QUESTION_COUNT,
  answersToLifestyle,
  missingQuestionIds,
  neighbourhoodAtLocation,
  preselectAnswers,
  questionsByDimension,
  type GeoPoint,
  type ProfileAnswers,
  type ProfileResponse,
} from "@nestly/shared";
import { ApiError, apiFetch } from "@/lib/api";
import { useSession } from "@/lib/session-context";
import { formatCurrency, toDateInputValue } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AvatarField } from "./avatar-field";
import { NeighbourhoodField } from "./neighbourhood-field";
import { QuestionField } from "./question-field";
import { StepProgress } from "./step-progress";

// Short labels: the strip is four tabs wide on a 390px phone, and a truncated
// tab reads as a bug. The page heading carries the full wording.
const STEPS = ["Area", "Budget", "Fit test", "You"] as const;

interface WizardState {
  location: GeoPoint | null;
  neighbourhoodId: string | null;
  budgetMin: string;
  budgetMax: string;
  moveInDate: string;
  leaseMonths: string;
  answers: ProfileAnswers;
  smoker: boolean;
  petsAllowed: boolean;
  displayName: string;
  bio: string;
  avatarFile: File | null;
}

function initialState(): WizardState {
  return {
    location: null,
    neighbourhoodId: null,
    budgetMin: "",
    budgetMax: "",
    moveInDate: toDateInputValue(null),
    leaseMonths: "11",
    answers: {},
    smoker: false,
    petsAllowed: false,
    displayName: "",
    bio: "",
    avatarFile: null,
  };
}

function toNumber(value: string): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : Number.NaN;
}

export function OnboardingWizard(): JSX.Element {
  const router = useRouter();
  const { setSession } = useSession();
  const [step, setStep] = useState(0);
  const [state, setState] = useState<WizardState>(initialState);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = useCallback(<K extends keyof WizardState>(key: K, value: WizardState[K]) => {
    setState((previous) => ({ ...previous, [key]: value }));
  }, []);

  const answer = useCallback((questionId: string, optionId: string) => {
    setState((previous) => ({
      ...previous,
      answers: { ...previous.answers, [questionId]: optionId },
    }));
    setError(null);
  }, []);

  useEffect(() => {
    let active = true;

    apiFetch<ProfileResponse>("/profile/me")
      .then((profile) => {
        if (!active) return;
        setPreviewUrl(profile.user.avatarUrl);
        const compatibility = profile.compatibility;
        setState((previous) => ({
          ...previous,
          displayName: profile.user.displayName,
          bio: profile.user.bio ?? "",
          location: profile.user.location ?? previous.location,
          // The area is stored as a pin, so match it back to its chip and keep
          // the picker on the area the user actually chose.
          neighbourhoodId: neighbourhoodAtLocation(profile.user.location)?.id ?? null,
          ...(compatibility
            ? {
                budgetMin: String(compatibility.budgetMin),
                budgetMax: String(compatibility.budgetMax),
                moveInDate: toDateInputValue(compatibility.moveInDate),
                leaseMonths: String(compatibility.leaseMonths),
                smoker: compatibility.smoker,
                petsAllowed: compatibility.petsAllowed,
                answers: preselectAnswers(compatibility),
              }
            : {}),
        }));
        setLoading(false);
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

  function handleAvatar(file: File | null): void {
    update("avatarFile", file);
    if (file) {
      setPreviewUrl(URL.createObjectURL(file));
    }
  }

  const answeredCount = PROFILE_QUESTION_COUNT - missingQuestionIds(state.answers).length;

  function validateStep(current: number): string | null {
    if (current === 0 && !state.location) {
      return "Pick the neighbourhood you live in so we can filter by distance";
    }
    if (current === 1) {
      const min = toNumber(state.budgetMin);
      const max = toNumber(state.budgetMax);
      if (!Number.isFinite(min) || min <= 0) return "Enter your minimum monthly budget";
      if (!Number.isFinite(max) || max <= 0) return "Enter your maximum monthly budget";
      if (max < min) return "Maximum budget must be at least the minimum";
      if (!state.moveInDate) return "Choose a move-in date";
      const lease = toNumber(state.leaseMonths);
      if (!Number.isFinite(lease) || lease < 1 || lease > 60) {
        return "Lease length must be between 1 and 60 months";
      }
    }
    if (current === 2) {
      const missing = missingQuestionIds(state.answers);
      if (missing.length > 0) {
        return `Answer every question in the fit test. ${missing.length} still to go, and they are what your match score is built from.`;
      }
    }
    if (current === 3 && state.displayName.trim().length < 2) {
      return "Add a display name of at least 2 characters";
    }
    return null;
  }

  function goNext(): void {
    const message = validateStep(step);
    if (message) {
      setError(message);
      return;
    }
    setError(null);
    setStep((previous) => Math.min(previous + 1, STEPS.length - 1));
  }

  function goBack(): void {
    setError(null);
    setStep((previous) => Math.max(previous - 1, 0));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    // Only the final step may save. A "Continue" click re-renders the same DOM
    // node as type="submit", and the browser can run that default action, so
    // the form would otherwise submit with half-filled state.
    if (step !== STEPS.length - 1) return;
    const message = validateStep(0) ?? validateStep(1) ?? validateStep(2) ?? validateStep(3);
    if (message) {
      setError(message);
      return;
    }
    if (!state.location) return;

    setSaving(true);
    setError(null);

    try {
      const lifestyle = answersToLifestyle(state.answers);
      await apiFetch<ProfileResponse>("/profile/me", {
        method: "PUT",
        body: JSON.stringify({
          ...lifestyle,
          budgetMin: toNumber(state.budgetMin),
          budgetMax: toNumber(state.budgetMax),
          moveInDate: new Date(`${state.moveInDate}T09:00:00.000Z`).toISOString(),
          leaseMonths: toNumber(state.leaseMonths),
          smoker: state.smoker,
          petsAllowed: state.petsAllowed,
          location: state.location,
        }),
      });

      if (state.avatarFile) {
        const form = new FormData();
        form.append("file", state.avatarFile);
        await apiFetch<{ avatarUrl: string }>("/profile/avatar", {
          method: "POST",
          body: form,
        });
      }

      const saved = await apiFetch<ProfileResponse>("/profile/me", {
        method: "PATCH",
        body: JSON.stringify({
          displayName: state.displayName.trim(),
          bio: state.bio,
          ...(state.location ? { location: state.location } : {}),
        }),
      });

      // The landing page and header read this, so update the session before
      // navigating: no stale "Create profile" button after onboarding.
      setSession(saved.user, saved.profileComplete);
      router.push("/profile");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not save your profile");
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="h-72 animate-pulse rounded-2xl border border-ink/10 bg-white" />;
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <StepProgress steps={STEPS} current={step} />

      <Card>
        {step === 0 ? (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-3xl leading-none">where do you live now?</h2>
              <p className="mt-1 text-sm text-ink/60">
                One tap. It is only used for distance, and nobody ever sees your exact
                address.
              </p>
            </div>
            <NeighbourhoodField
              value={state.location}
              selectedId={state.neighbourhoodId}
              onChange={(point, neighbourhoodId) => {
                setState((previous) => ({
                  ...previous,
                  location: point,
                  neighbourhoodId,
                }));
              }}
              onError={setError}
            />
          </div>
        ) : null}

        {step === 1 ? (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-3xl leading-none">budget & dates</h2>
              <p className="mt-1 text-sm text-ink/60">
                Rent per person, per month. We only show matches whose budget overlaps
                yours.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="budgetMin">Minimum budget (per month)</Label>
                <Input
                  id="budgetMin"
                  type="number"
                  min={0}
                  step={500}
                  inputMode="numeric"
                  placeholder="15000"
                  className="mt-1.5"
                  value={state.budgetMin}
                  onChange={(event) => update("budgetMin", event.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="budgetMax">Maximum budget (per month)</Label>
                <Input
                  id="budgetMax"
                  type="number"
                  min={0}
                  step={500}
                  inputMode="numeric"
                  placeholder="30000"
                  className="mt-1.5"
                  value={state.budgetMax}
                  onChange={(event) => update("budgetMax", event.target.value)}
                />
              </div>
            </div>
            {state.budgetMin && state.budgetMax ? (
              <p className="text-xs text-ink/50">
                Selected range: {formatCurrency(toNumber(state.budgetMin))} –{" "}
                {formatCurrency(toNumber(state.budgetMax))} per month
              </p>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="moveInDate">Move-in date</Label>
                <Input
                  id="moveInDate"
                  type="date"
                  className="mt-1.5"
                  min={new Date().toISOString().slice(0, 10)}
                  max={new Date(Date.now() + 300 * 24 * 60 * 60 * 1000)
                    .toISOString()
                    .slice(0, 10)}
                  value={state.moveInDate}
                  onChange={(event) => update("moveInDate", event.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="leaseMonths">Lease length (months)</Label>
                <Input
                  id="leaseMonths"
                  type="number"
                  min={1}
                  max={60}
                  inputMode="numeric"
                  className="mt-1.5"
                  value={state.leaseMonths}
                  onChange={(event) => update("leaseMonths", event.target.value)}
                />
              </div>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-3xl leading-none">the fit test</h2>
              <p className="mt-1 text-sm text-ink/60">
                {PROFILE_QUESTION_COUNT} quick questions about how you actually live. Your
                answers become the criteria other people see and the score we match on.
              </p>
              <div className="mt-3 flex items-center gap-3">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/10">
                  <div
                    className="h-full rounded-full bg-forest-600 transition-all"
                    style={{
                      width: `${Math.round((answeredCount / PROFILE_QUESTION_COUNT) * 100)}%`,
                    }}
                  />
                </div>
                <span className="text-[11px] font-bold text-ink/50">
                  {answeredCount} / {PROFILE_QUESTION_COUNT}
                </span>
              </div>
            </div>

            {questionsByDimension().map((group) => (
              <section key={group.dimension.key} className="space-y-2">
                <p className="label-caps text-forest-700">{group.dimension.label}</p>
                {group.questions.map((question) => (
                  <QuestionField
                    key={question.id}
                    question={question}
                    value={state.answers[question.id]}
                    onChange={(optionId) => answer(question.id, optionId)}
                    columns={question.options.length > 5 ? 4 : 2}
                  />
                ))}
              </section>
            ))}

            <div>
              <p className="label-caps text-forest-700">House rules</p>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-ink/10 bg-paper/60 p-4">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 accent-bloom-500"
                    checked={state.smoker}
                    onChange={(event) => update("smoker", event.target.checked)}
                  />
                  <span>
                    <span className="block text-sm font-medium">I smoke</span>
                    <span className="block text-xs text-ink/55">
                      Non-smokers only see non-smokers.
                    </span>
                  </span>
                </label>
                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-ink/10 bg-paper/60 p-4">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 accent-bloom-500"
                    checked={state.petsAllowed}
                    onChange={(event) => update("petsAllowed", event.target.checked)}
                  />
                  <span>
                    <span className="block text-sm font-medium">
                      I&apos;m happy living with pets
                    </span>
                    <span className="block text-xs text-ink/55">
                      This has to match on both sides.
                    </span>
                  </span>
                </label>
              </div>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-3xl leading-none">photo & bio</h2>
              <p className="mt-1 text-sm text-ink/60">
                A photo helps, but it is optional. Your name and answers are enough to
                appear in a deck.
              </p>
            </div>

            <AvatarField
              previewUrl={previewUrl}
              onSelect={handleAvatar}
              onError={setError}
            />

            <div>
              <Label htmlFor="displayName">Display name</Label>
              <Input
                id="displayName"
                className="mt-1.5"
                maxLength={40}
                value={state.displayName}
                onChange={(event) => update("displayName", event.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="bio">Short bio</Label>
              <Textarea
                id="bio"
                className="mt-1.5"
                rows={4}
                maxLength={MAX_BIO_LENGTH}
                placeholder="Tidy, cook most evenings, work from home three days a week. Looking for a calm flat with a balcony."
                value={state.bio}
                onChange={(event) => update("bio", event.target.value)}
              />
              <div className="mt-1.5 flex items-start justify-between gap-4">
                <p className="text-xs text-clay-700">{BIO_WARNING}</p>
                <span className="shrink-0 text-xs text-ink/45">
                  {state.bio.length}/{MAX_BIO_LENGTH}
                </span>
              </div>
            </div>
          </div>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="mt-5 rounded-xl border-2 border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
          >
            {error}
          </p>
        ) : null}

        <div className="mt-6 flex items-center justify-between gap-3">
          <Button variant="ghost" onClick={goBack} disabled={step === 0 || saving}>
            Back
          </Button>
          <div className="flex items-center gap-2">
            {step < STEPS.length - 1 ? (
              <Button key="continue" onClick={goNext}>
                Continue
              </Button>
            ) : (
              <Button key="submit" type="submit" disabled={saving}>
                {saving ? "Saving…" : "Save profile"}
              </Button>
            )}
          </div>
        </div>
      </Card>
    </form>
  );
}
