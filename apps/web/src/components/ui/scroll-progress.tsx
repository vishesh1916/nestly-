"use client";

import { useEffect, useRef } from "react";

/**
 * A 2px film-leader rule across the top of the page that fills as you scroll.
 * One rAF-throttled scroll listener writing a single transform — no layout
 * reads per frame, nothing repainted but the rule itself.
 */
export function ScrollProgress(): JSX.Element {
  const fillRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const fill = fillRef.current;
    if (!fill) return;

    let frame = 0;

    function paint(): void {
      frame = 0;
      const doc = document.documentElement;
      const travel = doc.scrollHeight - window.innerHeight;
      const progress = travel > 0 ? Math.min(1, Math.max(0, window.scrollY / travel)) : 0;
      fill!.style.transform = `scaleX(${progress.toFixed(4)})`;
      fill!.style.opacity = progress > 0.004 ? "1" : "0";
    }

    function schedule(): void {
      if (frame === 0) frame = window.requestAnimationFrame(paint);
    }

    paint();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <div aria-hidden="true" className="scroll-rail">
      <div ref={fillRef} className="scroll-rail__fill" />
    </div>
  );
}
