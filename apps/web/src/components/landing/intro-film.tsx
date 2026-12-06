"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

/** Stage leaves at 1.95 s, the curtain clears by 2.7 s. */
const CURTAIN_MS = 1950;
const DONE_MS = 2700;

/**
 * A title card, not a spinner: a hairline ring, three ticks of a countdown and
 * the wordmark tightening until a rule draws under it — then the whole frame
 * lifts. It runs once per browser session.
 *
 * Whether it plays at all is decided by the boot script in the root layout,
 * before the first paint (`html.intro-pending`), so a repeat visit never shows
 * the overlay for a frame. The markup is still rendered on the server and
 * hidden by CSS until that class is present, which keeps hydration identical.
 */
export function IntroFilm(): JSX.Element | null {
  const [phase, setPhase] = useState<"hold" | "lifting" | "done">("hold");

  useEffect(() => {
    const root = document.documentElement;

    if (!root.classList.contains("intro-pending")) {
      setPhase("done");
      return;
    }

    const lift = window.setTimeout(() => setPhase("lifting"), CURTAIN_MS);
    const done = window.setTimeout(() => {
      root.classList.remove("intro-pending");
      setPhase("done");
    }, DONE_MS);

    return () => {
      window.clearTimeout(lift);
      window.clearTimeout(done);
      root.classList.remove("intro-pending");
    };
  }, []);

  if (phase === "done") return null;

  return (
    <div aria-hidden="true" className={cn("intro", phase === "lifting" && "intro--lift")}>
      <div className="intro__stage">
        <div className="intro__ring">
          <span className="intro__tick" style={{ animationDelay: "120ms" }}>
            01
          </span>
          <span className="intro__tick" style={{ animationDelay: "700ms" }}>
            02
          </span>
          <span className="intro__tick" style={{ animationDelay: "1280ms" }}>
            03
          </span>
        </div>
        <p className="intro__word wordmark">nestly</p>
        <span className="intro__rule" />
        <p className="intro__caption">Bengaluru · living preferences only</p>
      </div>
    </div>
  );
}
