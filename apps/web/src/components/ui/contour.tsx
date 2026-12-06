import { cn } from "@/lib/cn";

/** Concentric rings around a score — the print motif behind the "GUJI" card. */
export function ContourScore({
  value,
  className,
}: {
  value: number;
  className?: string;
}): JSX.Element {
  return (
    <div className={cn("relative h-[86px] w-[86px] shrink-0", className)}>
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
        {[46, 37, 28, 19].map((radius, index) => (
          <ellipse
            key={radius}
            cx="50"
            cy="50"
            rx={radius}
            ry={radius * 0.88}
            fill="none"
            stroke="#ec4b9b"
            strokeWidth={index === 0 ? 2 : 1.3}
            opacity={1 - index * 0.16}
          />
        ))}
      </svg>
      <span className="absolute inset-0 grid place-items-center">
        <span className="text-center">
          <span className="block font-display text-xl leading-none text-bloom-600">
            {value}%
          </span>
          <span className="mt-0.5 block text-[8px] font-bold uppercase tracking-[0.14em] text-ink/45">
            fit
          </span>
        </span>
      </span>
      <span className="sr-only">{value} percent compatibility</span>
    </div>
  );
}
