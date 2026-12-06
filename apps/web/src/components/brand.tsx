import Link from "next/link";
import { cn } from "@/lib/cn";

/**
 * The pink wordmark from the brand reference, paired with the mark in
 * `public/nestly-mark.png`. The mark's white plate was removed so it sits on
 * the app's own paper/cream rather than a white square. It is decorative: the
 * wordmark carries the accessible name, so the image is hidden from screen
 * readers.
 */
export function Brand({
  size = "md",
  className,
  showMark = true,
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
  showMark?: boolean;
}): JSX.Element {
  const text = {
    sm: "text-2xl [text-shadow:2px_2px_0_#2f5d43]",
    md: "text-3xl [text-shadow:3px_3px_0_#2f5d43]",
    lg: "text-6xl sm:text-7xl [text-shadow:4px_4px_0_#2f5d43]",
  } as const;

  const mark = {
    sm: "h-8 w-8 p-0.5",
    md: "h-10 w-10 p-0.5",
    lg: "h-[4.5rem] w-[4.5rem] p-1 sm:h-24 sm:w-24",
  } as const;

  return (
    <Link
      href="/"
      aria-label="nestly home"
      className={cn(
        "inline-flex items-center gap-2 rounded-sm focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-paper",
        className,
      )}
    >
      {showMark ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src="/nestly-mark.png"
          alt=""
          aria-hidden="true"
          width={512}
          height={512}
          className={cn(
            // Transparent artwork on the app's card cream, ringed like a badge.
            "shrink-0 rounded-full bg-card object-contain ring-1 ring-ink/10",
            mark[size],
          )}
        />
      ) : null}
      <span className={cn("wordmark", text[size])}>nestly</span>
    </Link>
  );
}
