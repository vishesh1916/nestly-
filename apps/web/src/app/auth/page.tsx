"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { APP_NAME, type SessionUser } from "@nestly/shared";
import { AppFrame } from "@/components/app-frame";
import { GoogleSignIn } from "@/components/auth/google-sign-in";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IndexTabs } from "@/components/ui/index-tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, apiFetch } from "@/lib/api";
import { useSession } from "@/lib/session-context";

interface AuthPayload {
  user: SessionUser;
  csrfToken: string;
  profileComplete: boolean;
}

export default function AuthPage(): JSX.Element {
  const router = useRouter();
  const { status, profileComplete, setSession } = useSession();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The root SessionProvider already checks `/auth/me`; reuse its answer
  // instead of firing a second request on every visit to this page.
  useEffect(() => {
    if (status === "authenticated") {
      router.replace(profileComplete ? "/discovery" : "/onboarding");
    }
  }, [status, profileComplete, router]);

  function finish(payload: AuthPayload): void {
    setSession(payload.user, payload.profileComplete);
    router.replace(payload.profileComplete ? "/discovery" : "/onboarding");
  }

  async function handleSend(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result = await apiFetch<{ sent: boolean; devCode?: string }>("/auth/otp/send", {
        method: "POST",
        body: JSON.stringify({ email: email.trim() }),
      });
      setDevCode(result.devCode ?? null);
      setStep("code");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not send a code");
    } finally {
      setBusy(false);
    }
  }

  /** Google returns a signed ID token; the API verifies it and opens the session. */
  async function handleGoogle(credential: string): Promise<void> {
    setError(null);
    setBusy(true);
    try {
      const payload = await apiFetch<AuthPayload>("/auth/google", {
        method: "POST",
        body: JSON.stringify({ credential }),
      });
      finish(payload);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Google sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const payload = await apiFetch<AuthPayload>("/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), token: code.trim() }),
      });
      finish(payload);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not verify that code");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppFrame showNav={false} showSeal={false}>
      <div className="mb-5">
        <p className="label-caps text-forest-700">Sign in</p>
        <h1 className="mt-1 font-display text-4xl leading-none text-ink">
          {step === "email" ? "welcome back" : "check your email"}
        </h1>
        <p className="mt-2 text-sm text-ink/65">
          {step === "email"
            ? `One-time code to your inbox. No passwords at ${APP_NAME}, ever.`
            : `We sent a 6-digit code to ${email}. It expires in 10 minutes.`}
        </p>
      </div>

      <IndexTabs items={["Email", "Code"]} activeIndex={step === "email" ? 0 : 1} />

      <Card className="rounded-tl-none">
        {step === "email" ? (
          <div className="space-y-4">
            <GoogleSignIn onCredential={handleGoogle} onError={setError} />
            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-ink/15" />
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink/40">
                or a code by email
              </span>
              <span className="h-px flex-1 bg-ink/15" />
            </div>
          <form onSubmit={handleSend} className="space-y-4" noValidate>
            <div>
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                className="mt-1.5"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <p className="mt-1.5 text-[11px] text-ink/50">
                One account per inbox. Your email is never shown to other members.
              </p>
            </div>
            <Button type="submit" className="w-full" disabled={busy || email.trim() === ""}>
              {busy ? "Sending code…" : "Send code"}
            </Button>
          </form>
          </div>
        ) : (
          <form onSubmit={handleVerify} className="space-y-4" noValidate>
            <div>
              <Label htmlFor="code">6-digit code</Label>
              <Input
                id="code"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                className="mt-1.5 tracking-[0.4em]"
                placeholder="000000"
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              />
            </div>
            {devCode ? (
              <p className="rounded-xl border-2 border-forest-300 bg-forest-100 px-3 py-2 text-[12px] text-forest-800">
                Local development: the code is <strong>{devCode}</strong> (it is also in the
                API log). Email delivery takes over once the Supabase keys are set.
              </p>
            ) : null}
            <Button type="submit" className="w-full" disabled={busy || code.length !== 6}>
              {busy ? "Verifying…" : "Verify and continue"}
            </Button>
            <Button
              variant="ghost"
              className="w-full"
              onClick={() => {
                setStep("email");
                setCode("");
                setDevCode(null);
              }}
            >
              Use a different email
            </Button>
          </form>
        )}

        {error ? (
          <p
            role="alert"
            className="mt-4 rounded-xl border-2 border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
          >
            {error}
          </p>
        ) : null}
      </Card>
    </AppFrame>
  );
}
