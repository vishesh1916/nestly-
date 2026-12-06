"use client";

import type { ProfileQuestion } from "@nestly/shared";
import { cn } from "@/lib/cn";

interface QuestionFieldProps {
  question: ProfileQuestion;
  /** The selected option id, or undefined when unanswered. */
  value: string | undefined;
  onChange: (optionId: string) => void;
  /** Number of columns for the option grid. */
  columns?: 2 | 4;
}

/**
 * One fit-test question as a radio group. Native radios keep keyboard and
 * screen-reader behaviour correct; the labels are styled as pills.
 */
export function QuestionField({
  question,
  value,
  onChange,
  columns = 2,
}: QuestionFieldProps): JSX.Element {
  return (
    <fieldset className="rounded-2xl border-2 border-ink/10 bg-paper/60 p-3.5">
      <legend className="px-1 text-[13px] font-bold">{question.prompt}</legend>
      <p className="mt-0.5 px-1 text-[11px] text-ink/55">{question.help}</p>
      <div
        className={cn(
          "mt-2.5 grid gap-1.5",
          columns === 4 ? "grid-cols-4" : "grid-cols-2",
        )}
      >
        {question.options.map((option) => {
          const checked = value === option.id;
          return (
            <label
              key={option.id}
              className={cn(
                "flex cursor-pointer items-center justify-center rounded-xl border-2 px-2 py-2 text-center text-[11.5px] font-semibold leading-tight transition-colors",
                "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ink has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-paper",
                checked
                  ? "border-ink bg-forest-700 text-paper"
                  : "border-ink/15 bg-card text-ink/70 hover:border-ink/35",
              )}
            >
              <input
                type="radio"
                name={question.id}
                value={option.id}
                checked={checked}
                onChange={() => onChange(option.id)}
                className="sr-only"
              />
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
