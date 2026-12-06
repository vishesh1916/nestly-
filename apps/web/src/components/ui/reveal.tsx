"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { cn } from "@/lib/cn";

type RevealVariant = "rise" | "mask" | "tilt";

/**
 * Reveals its children the first time they scroll into view.
 *
 * The hidden state is gated behind `html.js` (set by the boot script in the root
 * layout), so with JavaScript disabled — or if hydration never happens — the
 * content is simply visible. The `mask` variant wipes text in with a clip path,
 * `tilt` lifts cards out of the page plane; both are pure CSS transitions, so
 * scrolling stays on the compositor.
 */
export function Reveal({
  children,
  className,
  delay = 0,
  variant = "rise",
  as: Tag = "div",
}: {
  children: React.ReactNode;
  className?: string;
  /** Stagger in milliseconds, for siblings that enter together. */
  delay?: number;
  variant?: RevealVariant;
  as?: "div" | "section" | "li";
}): JSX.Element {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    if (typeof IntersectionObserver === "undefined") {
      element.classList.add("is-visible");
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          element.classList.add("is-visible");
          observer.disconnect();
        }
      },
      // Start slightly before the element reaches the fold, so the motion has
      // finished by the time it is properly in view.
      { rootMargin: "0px 0px -6% 0px", threshold: 0.05 },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag
      // The union of element types is safe here: every tag accepts these props.
      ref={ref as never}
      data-reveal={variant}
      style={delay > 0 ? ({ "--reveal-delay": `${delay}ms` } as CSSProperties) : undefined}
      className={cn("reveal", className)}
    >
      {children}
    </Tag>
  );
}
