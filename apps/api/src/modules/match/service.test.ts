import { beforeEach, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { encryptMessage } from "../../lib/crypto";
import { createMatchService } from "./service";
import type { MatchRepository, MatchWithUsersRow } from "./repository";

const ME = "11111111-1111-4111-8111-111111111111";
const THEM = "22222222-2222-4222-8222-222222222222";
const MATCH_ID = "33333333-3333-4333-8333-333333333333";
const key = randomBytes(32);

function row(overrides: Partial<MatchWithUsersRow> = {}): MatchWithUsersRow {
  return {
    id: MATCH_ID,
    user1Id: ME,
    user2Id: THEM,
    compatibilityScore: 87,
    matchedAt: new Date("2026-12-01T10:00:00.000Z"),
    user1: {
      id: ME,
      displayName: "Me",
      avatarUrl: null,
      bio: null,
      compatibility: { budgetMin: 1, budgetMax: 2 },
    },
    user2: {
      id: THEM,
      displayName: "Them",
      avatarUrl: "https://cdn.example.com/them.png",
      bio: "Tidy and quiet",
      compatibility: { budgetMin: 18000, budgetMax: 32000 },
    },
    messages: [],
    ...overrides,
  };
}

describe("match service", () => {
  let rows: MatchWithUsersRow[];
  let unread: Map<string, number>;
  let repo: MatchRepository;

  beforeEach(() => {
    rows = [row()];
    unread = new Map([[MATCH_ID, 2]]);
    repo = {
      async listForUser() {
        return rows;
      },
      async findForUser(matchId) {
        return rows.find((r) => r.id === matchId) ?? null;
      },
      async unreadCounts() {
        return unread;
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
    };
  });

  it("maps the counterpart, not the viewer, into the summary", async () => {
    const service = createMatchService({ repo, key });
    const result = await service.list(ME);
    expect(result.matches).toHaveLength(1);
    expect(result.matches[0]?.counterpart.userId).toBe(THEM);
    expect(result.matches[0]?.counterpart.budgetMax).toBe(32000);
    expect(result.matches[0]?.counterpart.areaLabel).toBe("Gomti Nagar, Lucknow");
    expect(result.matches[0]?.counterpart.distanceBand).toBe("10–25 km away");
    expect(result.matches[0]?.lastMessageAt).toBeNull();
    expect(result.matches[0]?.unreadCount).toBe(2);
  });

  it("decrypts the last-message preview", async () => {
    rows = [
      row({
        messages: [
          {
            sentAt: new Date("2026-12-02T09:30:00.000Z"),
            ciphertext: encryptMessage("Is the room still free?", key),
          },
        ],
      }),
    ];
    const service = createMatchService({ repo, key });
    const result = await service.list(ME);
    expect(result.matches[0]?.lastMessagePreview).toBe("Is the room still free?");
    expect(result.matches[0]?.lastMessageAt).toBe("2026-12-02T09:30:00.000Z");
  });

  it("truncates a long preview and never leaks ciphertext", async () => {
    rows = [
      row({
        messages: [
          { sentAt: new Date(), ciphertext: encryptMessage("x".repeat(200), key) },
        ],
      }),
    ];
    const service = createMatchService({ repo, key });
    const preview = (await service.list(ME)).matches[0]?.lastMessagePreview ?? "";
    expect(preview.length).toBeLessThanOrEqual(81);
    expect(preview.endsWith("…")).toBe(true);
  });

  it("picks the other participant's details from either side", async () => {
    const service = createMatchService({ repo, key });
    const result = await service.list(THEM);
    expect(result.matches[0]?.counterpart.userId).toBe(ME);
  });

  it("returns detail for a participant", async () => {
    const service = createMatchService({ repo, key });
    const detail = await service.getDetail(ME, MATCH_ID);
    expect(detail.match.compatibilityScore).toBe(87);
    expect(detail.disclaimer).toContain("do not discriminate");
  });

  it("hides matches from non-participants", async () => {
    const service = createMatchService({ repo, key });
    await expect(
      service.getDetail(ME, "44444444-4444-4444-8444-444444444444"),
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});
