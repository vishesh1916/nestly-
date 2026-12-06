import { DISCLAIMER } from "@nestly/shared";
import { cn } from "@/lib/cn";

/** Legal disclaimer. Required on profile cards, deck cards and listings. */
export function Disclaimer({ className }: { className?: string }): JSX.Element {
  return (
    <p
      className={cn(
        "rule-dashed pt-2 text-[10px] font-semibold uppercase leading-relaxed tracking-[0.12em] text-ink/45",
        className,
      )}
    >
      {DISCLAIMER}
    </p>
  );
}
