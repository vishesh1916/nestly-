"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

const SEEN_KEY = "nestly.intro.v1";
/** Stage leaves at 1.95 s, the curtain clears by 2.7 s. */
const CURTAIN_MS = 1950;
const DONE_MS = 2700;

/**
 * A title card, not a spinner: a hairline ring, three ticks of a countdown and
 * the wordmark tightening until a rule draws under it — then the whole frame
 * lifts. It runs once per browser session, is skipped entirely for anyone who
 * asked for reduced motion, and never blocks the page for long enough to read
 * about the product.
 */
export function IntroFilm(): JSX.Element | null {
  const [phase, setPhase] = useState<"hold" | "lifting" | "done">("hold");

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seen = window.sessionStorage.getItem(SEEN_KEY) === "1";

    if (reduced || seen) {
      setPhase("done");
      return;
    }

    window.sessionStorage.setItem(SEEN_KEY, "1");
    const lift = window.setTimeout(() => setPhase("lifting"), CURTAIN_MS);
    const done = window.setTimeout(() => setPhase("done"), DONE_MS);

    return () => {
      window.clearTimeout(lift);
      window.clearTimeout(done);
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
