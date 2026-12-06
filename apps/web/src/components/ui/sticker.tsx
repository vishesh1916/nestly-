import { cn } from "@/lib/cn";

/**
 * Circular seal with text on a path — the "coffee journal" motif from the
 * reference, repurposed as the legal promise: living preferences only.
 */
export function StickerBadge({ className }: { className?: string }): JSX.Element {
  return (
    <div
      className={cn("relative h-20 w-20 text-forest-700", className)}
      aria-hidden="true"
    >
      <svg viewBox="0 0 100 100" className="h-full w-full">
        <defs>
          <path
            id="nestly-seal"
            d="M50,50 m-37,0 a37,37 0 1,1 74,0 a37,37 0 1,1 -74,0"
          />
        </defs>
        <circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <circle
          cx="50"
          cy="50"
          r="31"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="2 3"
        />
        <text
          fill="currentColor"
          fontSize="8"
          fontWeight="700"
          letterSpacing="1.9"
          fontFamily="var(--font-sans), sans-serif"
        >
          <textPath href="#nestly-seal" startOffset="0%">
            LIVING PREFERENCES ONLY · NO DISCRIMINATION ·
          </textPath>
        </text>
        <path
          d="M42 55 V45 L50 39 L58 45 V55 Z M47 55 V49 H53 V55"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
