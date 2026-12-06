"use client";

import { useEffect, useRef } from "react";

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleIdentityApi {
  accounts: {
    id: {
      initialize: (options: {
        client_id: string;
        callback: (response: GoogleCredentialResponse) => void;
        ux_mode?: "popup" | "redirect";
      }) => void;
      renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentityApi;
  }
}

const SCRIPT_ID = "nestly-google-identity";

/**
 * Renders Google's official "Continue with Google" button when
 * NEXT_PUBLIC_GOOGLE_CLIENT_ID is configured. The browser receives a signed ID
 * token and hands it to the API, which verifies it before issuing a session —
 * no Google access token is ever stored.
 *
 * With no client id the component renders nothing, so a local checkout without
 * Google credentials still signs in by email.
 */
export function GoogleSignIn({
  onCredential,
  onError,
}: {
  onCredential: (credential: string) => void;
  onError: (message: string) => void;
}): JSX.Element | null {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
  const containerRef = useRef<HTMLDivElement | null>(null);
  const handlers = useRef({ onCredential, onError });
  handlers.current = { onCredential, onError };

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;

    function render(): void {
      const google = window.google;
      const container = containerRef.current;
      if (cancelled || !google || !container) return;

      google.accounts.id.initialize({
        client_id: clientId,
        ux_mode: "popup",
        callback: (response) => {
          if (response.credential) {
            handlers.current.onCredential(response.credential);
          } else {
            handlers.current.onError("Google sign-in was cancelled.");
          }
        },
      });
      google.accounts.id.renderButton(container, {
        type: "standard",
        theme: "outline",
        size: "large",
        shape: "pill",
        text: "continue_with",
        logo_alignment: "left",
        width: 300,
      });
    }

    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      if (window.google) {
        render();
      } else {
        existing.addEventListener("load", render);
      }
      return () => existing.removeEventListener("load", render);
    }

    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.addEventListener("load", render);
    document.head.appendChild(script);

    return () => {
      cancelled = true;
      script.removeEventListener("load", render);
    };
  }, [clientId]);

  if (!clientId) return null;

  return (
    <div>
      <div ref={containerRef} className="flex justify-center" />
      <p className="mt-2 text-center text-[11px] text-ink/45">
        Google confirms your email, so there is no code to wait for.
      </p>
    </div>
  );
}
