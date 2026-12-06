import type { Metadata } from "next";
import { AppFrame } from "@/components/app-frame";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";

export const metadata: Metadata = {
  title: "How you live · nestly",
};

export default function OnboardingPage(): JSX.Element {
  return (
    <AppFrame showNav={false}>
      <div className="mb-5">
        <p className="label-caps text-forest-700">Four steps</p>
        <h1 className="mt-1 font-display text-4xl leading-none text-ink">
          how do you live?
        </h1>
        <p className="mt-2 text-sm text-ink/65">
          Where you live, your budget and dates, then a short fit test about living
          habits. Nothing about protected characteristics.
        </p>
      </div>
      <OnboardingWizard />
    </AppFrame>
  );
}
