import type { Metadata } from "next";
import { AppFrame } from "@/components/app-frame";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";

export const metadata: Metadata = {
  title: "Your living compatibility profile — nestly",
};

export default function OnboardingPage(): JSX.Element {
  return (
    <AppFrame showNav={false}>
      <div className="mb-5">
        <p className="label-caps text-forest-700">Living compatibility profile</p>
        <h1 className="mt-1 font-display text-4xl leading-none text-ink">
          how do you live?
        </h1>
        <p className="mt-2 text-sm text-ink/65">
          Neighbourhood, budget and dates, then a short fit test about living habits —
          never about protected characteristics.
        </p>
      </div>
      <OnboardingWizard />
    </AppFrame>
  );
}
