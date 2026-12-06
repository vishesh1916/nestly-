import { cn } from "@/lib/cn";

/**
 * The stacked index-card tabs from the reference. Purely presentational: the
 * tab strip previews the queue (or step order) and the active card sits below.
 */
export function IndexTabs({
  items,
  activeIndex = 0,
  className,
}: {
  items: string[];
  activeIndex?: number;
  className?: string;
}): JSX.Element {
  return (
    <div className={cn("flex items-end gap-1.5 px-1", className)} aria-hidden="true">
      {items.map((label, index) => {
        const active = index === activeIndex;
        return (
          <div
            key={`${label}-${index}`}
            className={cn(
              "min-w-0 flex-1 truncate rounded-t-xl border-2 border-b-0 px-1 text-center text-[9px] font-bold uppercase tracking-[0.06em] transition-all sm:px-2 sm:text-[10px] sm:tracking-[0.16em]",
              active
                ? "border-ink/15 bg-card pb-1.5 pt-2 text-ink/70"
                : "border-ink/10 bg-paperDeep/80 pb-1 pt-1.5 text-ink/40",
            )}
          >
            {label}
          </div>
        );
      })}
    </div>
  );
}
