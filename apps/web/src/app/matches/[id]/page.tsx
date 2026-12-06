import type { Metadata } from "next";
import { AppFrame } from "@/components/app-frame";
import { ChatThread } from "@/components/chat/chat-thread";

export const metadata: Metadata = {
  title: "Chat · nestly",
};

export default function ChatPage({ params }: { params: { id: string } }): JSX.Element {
  return (
    // A focused conversation: the fixed bottom nav was covering the send button
    // on short phone viewports, and the thread has its own back link.
    <AppFrame active="matches" wide showNav={false}>
      <ChatThread matchId={params.id} />
    </AppFrame>
  );
}
