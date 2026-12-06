"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { NotificationSummary } from "@nestly/shared";
import { apiFetch } from "@/lib/api";

/** In-app bell: unread chat messages across matches, refreshed every 30s. */
export function NotificationBell(): JSX.Element {
  const [summary, setSummary] = useState<NotificationSummary | null>(null);

  useEffect(() => {
    let active = true;

    const load = (): void => {
      apiFetch<NotificationSummary>("/notifications/summary")
        .then((result) => {
          if (active) setSummary(result);
        })
        .catch(() => {
          // Signed out or offline: the bell simply stays quiet.
        });
    };

    load();
    const timer = setInterval(load, 30_000);
    const onVisible = (): void => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const unread = summary?.unreadMessages ?? 0;
  const label = unread > 0 ? `${unread} unread messages` : "Matches";

  return (
    <Link
      href="/matches"
      aria-label={label}
      title={label}
      className="relative grid h-9 w-9 place-items-center rounded-full border-2 border-ink/15 text-ink/70 transition-colors hover:border-ink/40 hover:text-ink"
    >
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        aria-hidden="true"
      >
        <path d="M6 9.5a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5H4.5S6 13.5 6 9.5Z" />
        <path d="M10 18.5a2 2 0 0 0 4 0" />
      </svg>
      {unread > 0 ? (
        <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-[1.25rem] place-items-center rounded-full border-2 border-ink bg-bloom-400 px-1 text-[10px] font-bold text-ink">
          {unread > 9 ? "9+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
