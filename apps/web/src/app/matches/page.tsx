import type { Metadata } from "next";
import { AppFrame } from "@/components/app-frame";
import { MatchList } from "@/components/matches/match-list";

export const metadata: Metadata = {
  title: "Your matches · nestly",
};

export default function MatchesPage(): JSX.Element {
  return (
    <AppFrame active="matches" wide>
      <div className="mb-4">
        <p className="label-caps text-forest-700">Mutual likes</p>
        <h1 className="mt-1 font-display text-4xl leading-none text-ink">matches</h1>
      </div>
      <MatchList />
    </AppFrame>
  );
}
