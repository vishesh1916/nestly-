"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { LIFESTYLE_DIMENSIONS } from "@nestly/shared";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

const TABS = [
  { id: "how", label: "How it works" },
  { id: "match", label: "What we match" },
  { id: "never", label: "Never asked" },
] as const;

const STEPS = [
  {
    title: "Build your living profile",
    body: "Budget, move-in date, lease length, neighbourhood and eight living habits. Four short steps, nothing else.",
  },
  {
    title: "See people who actually fit",
    body: "Budget, dates, distance and dealbreakers are filtered first — then ranked by how similarly you live.",
  },
  {
    title: "Like, match, chat",
    body: "A mutual like opens a private chat so you can agree on the boring details and meet safely.",
  },
];

const NEVER_ASKED = [
  "race or ethnicity",
  "religion",
  "gender identity",
  "sexual orientation",
  "national origin",
  "family status",
  "disability",
  "age",
];

/**
 * The three index-card tabs on the landing page. Each tab is a real control:
 * clicking (or arrowing through) the strip swaps the single card below it, so
 * exactly one panel is on screen at a time.
 */
export function LandingExplainer(): JSX.Element {
  const [active, setActive] = useState(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function select(index: number, focus = false): void {
    const next = (index + TABS.length) % TABS.length;
    setActive(next);
    if (focus) tabRefs.current[next]?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      select(index + 1, true);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      select(index - 1, true);
    } else if (event.key === "Home") {
      event.preventDefault();
      select(0, true);
    } else if (event.key === "End") {
      event.preventDefault();
      select(TABS.length - 1, true);
    }
  }

  return (
    <div>
      <div
        role="tablist"
        aria-label="How nestly works"
        className="flex items-end gap-1.5 px-1"
      >
        {TABS.map((tab, index) => {
          const isActive = index === active;
          return (
            <button
              key={tab.id}
              ref={(element) => {
                tabRefs.current[index] = element;
              }}
              type="button"
              role="tab"
              id={`landing-tab-${tab.id}`}
              aria-selected={isActive}
              aria-controls={`landing-panel-${tab.id}`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => select(index)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={cn(
                "min-w-0 flex-1 cursor-pointer rounded-t-xl border-2 border-b-0 px-1 pb-1.5 pt-2 text-center text-[9.5px] font-bold uppercase leading-tight tracking-[0.06em] transition-colors sm:text-[10.5px] sm:tracking-[0.12em]",
                isActive
                  ? "relative z-10 -mb-[2px] border-ink/20 bg-card pb-2 text-ink"
                  : "border-ink/10 bg-paperDeep/70 text-ink/45 hover:bg-paperDeep hover:text-ink/75",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <Card className="rounded-t-none">
        {TABS.map((tab, index) =>
          index === active ? (
            <div
              key={tab.id}
              role="tabpanel"
              id={`landing-panel-${tab.id}`}
              aria-labelledby={`landing-tab-${tab.id}`}
              tabIndex={0}
              className="panel-in focus-visible:outline-none"
            >
              {tab.id === "how" ? (
                <>
                  <h2 className="font-display text-3xl leading-none text-ink">
                    three steps, no quiz
                  </h2>
                  <div className="mt-5 grid gap-4 sm:grid-cols-3">
                    {STEPS.map((step, stepIndex) => (
                      <div key={step.title} className="rounded-2xl bg-paper/60 p-4">
                        <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-ink bg-bloom-300 font-display text-sm">
                          {stepIndex + 1}
                        </span>
                        <h3 className="mt-3 text-sm font-bold uppercase tracking-[0.08em]">
                          {step.title}
                        </h3>
                        <p className="mt-1.5 text-[13px] leading-relaxed text-ink/65">
                          {step.body}
                        </p>
                      </div>
                    ))}
                  </div>
                </>
              ) : null}

              {tab.id === "match" ? (
                <>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-display text-3xl leading-none text-ink">
                      what we match on
                    </h2>
                    <p className="label-caps text-forest-700">The eight dimensions</p>
                  </div>
                  <p className="mt-2 max-w-xl text-sm text-ink/65">
                    Living habits and logistics. Every slider is a day-to-day habit,
                    never a personal characteristic.
                  </p>
                  <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                    {LIFESTYLE_DIMENSIONS.map((dimension) => (
                      <li
                        key={dimension.key}
                        className="rounded-xl border-2 border-ink/10 bg-paper/60 px-3 py-2"
                      >
                        <p className="text-[13px] font-bold">{dimension.label}</p>
                        <p className="text-[11px] text-ink/55">{dimension.help}</p>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}

              {tab.id === "never" ? (
                <>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-display text-3xl leading-none text-ink">
                      what we never ask
                    </h2>
                    <p className="label-caps text-bloom-600">Hard line</p>
                  </div>
                  <p className="mt-2 max-w-xl text-sm text-ink/65">
                    Fair housing law. We do not collect these, store them, or let them
                    influence your matches.
                  </p>
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {NEVER_ASKED.map((item) => (
                      <li key={item}>
                        <Badge tone="outline" className="px-3 py-1.5 text-[11px]">
                          <span aria-hidden="true" className="text-bloom-600">
                            ✕
                          </span>
                          {item}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-5 rounded-2xl border-2 border-forest-300 bg-forest-100/70 p-4 text-[13px] leading-relaxed text-forest-800">
                    Your bio is plain text and is never parsed into filters. Write about
                    how you live and what you are looking for — nothing more is needed.
                  </div>
                </>
              ) : null}
            </div>
          ) : null,
        )}
      </Card>
    </div>
  );
}
