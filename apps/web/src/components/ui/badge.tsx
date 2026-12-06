import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type Tone = "neutral" | "pink" | "green" | "outline";

const tones: Record<Tone, string> = {
  neutral: "bg-paperDeep text-ink/75 border-ink/15",
  pink: "bg-bloom-100 text-bloom-700 border-bloom-300",
  green: "bg-forest-100 text-forest-700 border-forest-300",
  outline: "bg-transparent text-ink/70 border-ink/25",
};

/** Rounded pill used for habits, filters and status — the "tastes like" chips. */
export function Badge({
  tone = "neutral",
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }): JSX.Element {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
