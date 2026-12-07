import { beforeEach, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import type { ChatSocketEvent } from "@nestly/shared";
import { createRealtimeBus } from "../../lib/realtime";
import { createChatService, type ChatService } from "./service";
import type { ChatRepository, MessageRow } from "./types";

const ME = "11111111-1111-4111-8111-111111111111";
const THEM = "22222222-2222-4222-8222-222222222222";
const STRANGER = "99999999-9999-4999-8999-999999999999";
const MATCH_ID = "33333333-3333-4333-8333-333333333333";
const key = randomBytes(32);

interface FakeRepo extends ChatRepository {
  messages: MessageRow[];
  readAt: Map<string, Date>;
  publishCalls: ChatSocketEvent[];
}

function createFakeRepo(): FakeRepo {
  const messages: MessageRow[] = [];
  const readAt = new Map<string, Date>();

  return {
    messages,
    readAt,
    get publishCalls() {
      return [];
    },
    async findMatch(matchId) {
      return matchId === MATCH_ID
        ? { id: MATCH_ID, user1Id: ME, user2Id: THEM }
        : null;
    },
    async findLocations(userIds) {
      return new Map(
        userIds.map((id) =>
          id === ME
            ? [id, { lat: 26.797, lng: 80.921 }]
            : [id, { lat: 26.8526, lng: 81.006 }],
        ),
      );
    },
    async findParticipants(matchId) {
      if (matchId !== MATCH_ID) return null;
      return {
        user1: { id: ME, displayName: "Me", avatarUrl: null },
        user2: { id: THEM, displayName: "Them", avatarUrl: "https://x/y.png" },
      };
    },
    async createMessage({ matchId, senderId, ciphertext }) {
      const row: MessageRow = {
        id: `msg-${messages.length + 1}`,
        matchId,
        senderId,
        ciphertext,
        sentAt: new Date(Date.now() + messages.length * 1000),
      };
      messages.push(row);
      return row;
    },
    async listMessages(matchId) {
      return messages.filter((message) => message.matchId === matchId);
    },
    async markRead(matchId, userId, at) {
      readAt.set(`${matchId}:${userId}`, at);
    },
    async conversationSummary() {
      return [
        {
          matchId: MATCH_ID,
          unreadCount: 3,
          displayName: "Them",
          avatarUrl: null,
        },
      ];
    },
  };
}

async function createService(repo: FakeRepo): Promise<{
  service: ChatService;
  events: ChatSocketEvent[];
}> {
  const realtime = await createRealtimeBus();
  const events: ChatSocketEvent[] = [];
  await realtime.subscribe(MATCH_ID, (event) => events.push(event));
  const service = createChatService({ repo, realtime, key });
  return { service, events };
}

describe("chat service", () => {
  let repo: FakeRepo;

  beforeEach(() => {
    repo = createFakeRepo();
  });

  it("stores ciphertext at rest and returns plaintext to the sender", async () => {
    const { service } = await createService(repo);
    const message = await service.send(ME, MATCH_ID, "  Is the room still free?  ");

    expect(message.body).toBe("Is the room still free?");
    const stored = repo.messages[0]!;
    expect(stored.ciphertext).not.toContain("room");
    expect(stored.ciphertext.startsWith("v1.")).toBe(true);
  });

  it("publishes a live event for the other participant", async () => {
    const { service, events } = await createService(repo);
    await service.send(ME, MATCH_ID, "hello");

    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: "message", message: { senderId: ME } });
  });

  it("returns decrypted history oldest-first with the counterpart", async () => {
    const { service } = await createService(repo);
    await service.send(ME, MATCH_ID, "first");
    await service.send(THEM, MATCH_ID, "second");

    const history = await service.history(THEM, MATCH_ID);
    expect(history.messages.map((message) => message.body)).toEqual(["first", "second"]);
    expect(history.counterpart.userId).toBe(ME);
    expect(history.counterpart.areaLabel).toBe("Alambagh, Lucknow");
    expect(history.counterpart.distanceBand).toBe("10–25 km away");
  });

  it("refuses non-participants with 403", async () => {
    const { service } = await createService(repo);
    await expect(service.history(STRANGER, MATCH_ID)).rejects.toMatchObject({
      statusCode: 403,
    });
    await expect(service.send(STRANGER, MATCH_ID, "let me in")).rejects.toMatchObject({
      statusCode: 403,
    });
    await expect(service.markRead(STRANGER, MATCH_ID)).rejects.toMatchObject({
      statusCode: 403,
    });
    expect(repo.messages).toHaveLength(0);
  });

  it("404s for an unknown match", async () => {
    const { service } = await createService(repo);
    await expect(
      service.send(ME, "44444444-4444-4444-8444-444444444444", "hi"),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("rejects empty and oversized messages", async () => {
    const { service } = await createService(repo);
    await expect(service.send(ME, MATCH_ID, "   ")).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
    await expect(service.send(ME, MATCH_ID, "x".repeat(2001))).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });

  it("marks the sender's read state on send and on explicit read", async () => {
    const { service } = await createService(repo);
    await service.send(ME, MATCH_ID, "hi");
    expect(repo.readAt.has(`${MATCH_ID}:${ME}`)).toBe(true);

    await service.markRead(THEM, MATCH_ID);
    expect(repo.readAt.has(`${MATCH_ID}:${THEM}`)).toBe(true);
  });

  it("summarises unread messages for the bell", async () => {
    const { service } = await createService(repo);
    const summary = await service.notifications(ME);
    expect(summary.unreadMessages).toBe(3);
    expect(summary.unreadMatches).toBe(1);
    expect(summary.matches[0]?.matchId).toBe(MATCH_ID);
  });
});
