"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { SessionUser } from "@nestly/shared";
import { ApiError, apiFetch } from "./api";

export interface MeResponse {
  user: SessionUser;
  profileComplete: boolean;
}

type SessionStatus = "loading" | "guest" | "authenticated";

interface SessionState {
  status: SessionStatus;
  user: SessionUser | null;
  profileComplete: boolean;
}

interface SessionValue extends SessionState {
  /** Set the session from a login/onboarding response without a refetch. */
  setSession(user: SessionUser, profileComplete: boolean): void;
  clearSession(): void;
  refreshSession(): Promise<void>;
}

const CACHE_KEY = "nestly.session.v1";
const SessionContext = createContext<SessionValue | null>(null);

function readCache(): { user: SessionUser; profileComplete: boolean } | null {
  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { user?: SessionUser; profileComplete?: boolean };
    if (!parsed.user?.id) return null;
    return { user: parsed.user, profileComplete: Boolean(parsed.profileComplete) };
  } catch {
    return null;
  }
}

function writeCache(user: SessionUser, profileComplete: boolean): void {
  try {
    window.sessionStorage.setItem(CACHE_KEY, JSON.stringify({ user, profileComplete }));
  } catch {
    // Private mode or a full quota: the live fetch still corrects the UI.
  }
}

function clearCache(): void {
  try {
    window.sessionStorage.removeItem(CACHE_KEY);
  } catch {
    // Ignore.
  }
}

/**
 * One source of truth for "who is signed in" on the client. It starts as
 * `loading` so server and client render the same first paint, hydrates a
 * cached member immediately when one exists, then revalidates against
 * `/api/auth/me`. The landing page uses `loading` to hold back the signed-out
 * CTA, so a signed-in member never sees "Create profile" while it resolves.
 */
export function SessionProvider({ children }: { children: React.ReactNode }): JSX.Element {
  const [state, setState] = useState<SessionState>({
    status: "loading",
    user: null,
    profileComplete: false,
  });

  const setSession = useCallback((user: SessionUser, profileComplete: boolean) => {
    setState({ status: "authenticated", user, profileComplete });
    writeCache(user, profileComplete);
  }, []);

  const clearSession = useCallback(() => {
    setState({ status: "guest", user: null, profileComplete: false });
    clearCache();
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const data = await apiFetch<MeResponse>("/auth/me");
      setSession(data.user, data.profileComplete);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        clearSession();
        return;
      }
      // A network error keeps the cached member rather than logging them out;
      // with no cache to trust, settle on the signed-out view.
      setState((prev) =>
        prev.status === "authenticated"
          ? prev
          : { status: "guest", user: null, profileComplete: false },
      );
    }
  }, [setSession, clearSession]);

  useEffect(() => {
    const cached = readCache();
    if (cached) setState({ status: "authenticated", ...cached });
    void refreshSession();
  }, [refreshSession]);

  const value = useMemo<SessionValue>(
    () => ({ ...state, setSession, clearSession, refreshSession }),
    [state, setSession, clearSession, refreshSession],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}
