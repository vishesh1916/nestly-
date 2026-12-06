"use client";

import { useEffect, useRef } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Disclaimer } from "@/components/disclaimer";

export interface MatchInfo {
  name: string;
  avatarUrl: string;
  score: number;
}

export function MatchModal({
  match,
  onClose,
}: {
  match: MatchInfo | null;
  onClose: () => void;
}): JSX.Element | null {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!match) return;
    closeRef.current?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [match, onClose]);

  if (!match) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink/55 p-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-title"
    >
      <div className="paper-card animate-pop-in w-full max-w-sm p-6 text-center">
        <p className="label-caps text-bloom-600">Mutual like</p>
        <h2
          id="match-title"
          className="mt-1 font-display text-4xl leading-none text-bloom-500 [text-shadow:2px_2px_0_#2f5d43]"
        >
          it&apos;s a match!
        </h2>

        <div className="mt-5 flex items-center justify-center gap-3">
          <div className="grid h-16 w-16 place-items-center rounded-full border-2 border-ink/20 bg-paperDeep font-display text-xl">
            you
          </div>
          <div className="grid h-16 w-16 place-items-center overflow-hidden rounded-full border-2 border-ink/20 bg-bloom-100">
            {match.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={match.avatarUrl}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="font-display text-xl text-bloom-600">
                {match.name.slice(0, 1).toUpperCase()}
              </span>
            )}
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-ink/70">
          You and <strong>{match.name}</strong> liked each other. That is a {match.score}%
          match on how you live. The chat is open for both of you now.
        </p>

        <div className="mt-5 flex flex-col gap-2">
          <ButtonLink href="/matches" className="w-full">
            Say hello
          </ButtonLink>
          <Button
            ref={closeRef}
            variant="secondary"
            className="w-full"
            onClick={onClose}
          >
            Keep swiping
          </Button>
        </div>

        <Disclaimer className="mt-4" />
      </div>
    </div>
  );
}
