"use client";

import { IndexTabs } from "@/components/ui/index-tabs";

export function StepProgress({
  steps,
  current,
}: {
  steps: readonly string[];
  current: number;
}): JSX.Element {
  return (
    <div className="mb-4">
      <IndexTabs items={[...steps]} activeIndex={current} />
      <p className="sr-only" aria-live="polite">
        Step {current + 1} of {steps.length}: {steps[current]}
      </p>
    </div>
  );
}
