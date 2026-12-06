import type { Metadata } from "next";
import { AppFrame } from "@/components/app-frame";
import { ChatThread } from "@/components/chat/chat-thread";

export const metadata: Metadata = {
  title: "Chat · nestly",
};

export default function ChatPage({ params }: { params: { id: string } }): JSX.Element {
  return (
    <AppFrame active="matches" wide>
      <ChatThread matchId={params.id} />
    </AppFrame>
  );
}
