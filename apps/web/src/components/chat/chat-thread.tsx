"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  MAX_MESSAGE_LENGTH,
  type ChatHistoryResponse,
  type ChatMessage,
} from "@nestly/shared";
import { cn } from "@/lib/cn";
import { ApiError } from "@/lib/api";
import {
  fetchChatHistory,
  markChatRead,
  openChatSocket,
  postChatMessage,
  type ChatConnection,
  type ChatSocketStatus,
} from "@/lib/chat-client";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { ReportDialog } from "@/components/moderation/report-dialog";

const STATUS_LABEL: Record<ChatSocketStatus, string> = {
  connecting: "Connecting…",
  open: "Live",
  closed: "Reconnecting…",
};

function timeOf(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function ChatThread({ matchId }: { matchId: string }): JSX.Element {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [counterpart, setCounterpart] = useState<ChatHistoryResponse["counterpart"] | null>(
    null,
  );
  const [status, setStatus] = useState<ChatSocketStatus>("connecting");
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [meId, setMeId] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  const connectionRef = useRef<ChatConnection | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);
  const meIdRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;

    fetchChatHistory(matchId)
      .then((history) => {
        if (!active) return;
        setMessages(history.messages);
        setCounterpart(history.counterpart);
        meIdRef.current = history.currentUserId;
        setMeId(history.currentUserId);
        setLoading(false);
        void markChatRead(matchId).catch(() => undefined);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          router.replace("/auth");
          return;
        }
        setError(
          caught instanceof ApiError ? caught.message : "Could not open this conversation",
        );
        setLoading(false);
      });

    const connection = openChatSocket(matchId, {
      onStatus: (next) => {
        if (active) setStatus(next);
      },
      onEvent: (event) => {
        if (!active) return;
        if (event.type === "message") {
          setMessages((previous) =>
            previous.some((message) => message.id === event.message.id)
              ? previous
              : [...previous, event.message],
          );
          // The thread is on screen, so anything arriving from the other person
          // is read. Without this the unread pill keeps climbing while chatting.
          if (meIdRef.current && event.message.senderId !== meIdRef.current) {
            void markChatRead(matchId).catch(() => undefined);
          }
        } else if (event.type === "error") {
          setError(event.message);
        }
      },
    });
    connectionRef.current = connection;

    return () => {
      active = false;
      connection.close();
      connectionRef.current = null;
    };
  }, [matchId, router]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [messages.length]);

  async function sendCurrent(): Promise<void> {
    const body = draft.trim();
    if (body.length === 0) return;
    setDraft("");
    setError(null);

    if (connectionRef.current?.send(body)) {
      // The server persists and broadcasts it back to both participants.
      return;
    }

    try {
      const message = await postChatMessage(matchId, body);
      setMessages((previous) => [...previous, message]);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not send that message");
      setDraft(body);
    }
  }

  if (error && messages.length === 0) {
    return (
      <div className="paper-card mx-auto max-w-xl p-5">
        <p role="alert" className="text-sm text-red-800">
          {error}
        </p>
        <ButtonLink href="/matches" variant="secondary" size="sm" className="mt-3">
          Back to matches
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-13rem)] flex-col md:h-[calc(100vh-15rem)]">
      <div className="flex items-center justify-between gap-3 border-b-2 border-ink/10 pb-3">
        <div className="flex min-w-0 items-center gap-3">
          <ButtonLink href="/matches" variant="ghost" size="sm" aria-label="Back to matches">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M15 6l-6 6 6 6" />
            </svg>
          </ButtonLink>
          <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-ink/15 bg-bloom-100">
            {counterpart?.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={counterpart.avatarUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="font-display text-base text-bloom-600">
                {(counterpart?.displayName ?? "?").slice(0, 1).toUpperCase()}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-2xl leading-none">
              {counterpart?.displayName ?? "Conversation"}
            </p>
            <p className="mt-0.5 truncate text-[10px] font-bold uppercase tracking-[0.12em] text-ink/40">
              {[
                [counterpart?.areaLabel, counterpart?.distanceBand]
                  .filter(Boolean)
                  .join(" · "),
                STATUS_LABEL[status],
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Badge tone="green" className="hidden sm:inline-flex">
            Encrypted at rest
          </Badge>
          <Button
            variant="ghost"
            size="sm"
            disabled={!counterpart}
            onClick={() => setReportOpen(true)}
            aria-label={
              counterpart ? `Report ${counterpart.displayName}` : "Report this member"
            }
          >
            Report
          </Button>
        </div>
      </div>

      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-label="Messages"
        className="flex-1 space-y-2 overflow-y-auto py-4"
      >
        {loading ? (
          <p className="text-center text-sm text-ink/50">Loading messages…</p>
        ) : messages.length === 0 ? (
          <div className="mx-auto max-w-xs text-center">
            <p className="font-display text-3xl leading-none">say hello</p>
            <p className="mt-2 text-[13px] leading-relaxed text-ink/60">
              You both swiped right. Pick a time for a viewing, ask about the deposit, and
              keep the first message short.
            </p>
          </div>
        ) : (
          messages.map((message) => {
            const mine = meId !== null && message.senderId === meId;
            return (
              <div
                key={message.id}
                className={cn("flex", mine ? "justify-end" : "justify-start")}
              >
                <div
                  className={cn(
                    "max-w-[80%] rounded-2xl border-2 px-3.5 py-2",
                    mine
                      ? "rounded-br-sm border-ink/20 bg-bloom-200"
                      : "rounded-bl-sm border-ink/10 bg-card",
                  )}
                >
                  <p className="whitespace-pre-wrap break-words text-[14px] leading-snug">
                    {message.body}
                  </p>
                  <p className="mt-1 text-right text-[10px] font-semibold text-ink/40">
                    {timeOf(message.sentAt)}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {error ? (
        <p role="alert" className="mb-2 rounded-xl border-2 border-red-300 bg-red-50 px-3 py-1.5 text-[12px] text-red-800">
          {error}
        </p>
      ) : null}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void sendCurrent();
        }}
        className="flex items-end gap-2 border-t-2 border-ink/10 pt-3"
      >
        <label htmlFor="message" className="sr-only">
          Message
        </label>
        <textarea
          id="message"
          rows={1}
          maxLength={MAX_MESSAGE_LENGTH}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void sendCurrent();
            }
          }}
          placeholder="Write a message…"
          className="max-h-28 min-h-11 flex-1 resize-none rounded-xl border-2 border-ink/20 bg-white/70 px-3 py-2.5 text-[14px] focus:border-forest-600"
        />
        <Button type="submit" disabled={draft.trim().length === 0}>
          Send
        </Button>
      </form>

      <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink/35">
        Encrypted in transit and at rest. End-to-end encryption arrives in a later
        release.
      </p>

      {reportOpen && counterpart ? (
        <ReportDialog
          target={{ userId: counterpart.userId, displayName: counterpart.displayName }}
          onClose={() => setReportOpen(false)}
        />
      ) : null}
    </div>
  );
}
