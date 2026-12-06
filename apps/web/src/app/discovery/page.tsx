import type { Metadata } from "next";
import { AppFrame } from "@/components/app-frame";
import { DeckView } from "@/components/discovery/deck-view";

export const metadata: Metadata = {
  title: "Your deck · nestly",
};

export default function DiscoveryPage(): JSX.Element {
  return (
    <AppFrame active="deck" wide>
      <DeckView />
    </AppFrame>
  );
}
