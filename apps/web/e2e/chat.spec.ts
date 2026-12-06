import { expect, test } from "@playwright/test";
import { BASE_URL, createAccount, like, uniqueSuffix } from "./helpers";

/**
 * Chat acceptance checks: a real WebSocket between two signed-in members, and
 * history that survives a refresh. Messages are persisted before broadcast, so
 * the reload assertion is about the database, not the socket.
 */
test("two matched members chat live and history survives a reload", async ({ browser }) => {
  const suffix = uniqueSuffix();
  const firstContext = await browser.newContext({ baseURL: BASE_URL });
  const secondContext = await browser.newContext({ baseURL: BASE_URL });

  try {
    const first = await createAccount(firstContext, `chat-a.${suffix}@example.com`, {
      displayName: `ChatterA${suffix}`,
    });
    const second = await createAccount(secondContext, `chat-b.${suffix}@example.com`, {
      displayName: `ChatterB${suffix}`,
    });

    // Match: the second member likes first, the first completes it.
    await like(secondContext, second.csrf, first.userId);
    const result = await like(firstContext, first.csrf, second.userId);
    expect(result.matched).toBe(true);
    expect(result.matchId).toBeTruthy();
    const matchId = result.matchId!;

    const firstPage = await firstContext.newPage();
    await firstPage.goto(`/matches/${matchId}`);
    await expect(firstPage.getByRole("log")).toBeVisible();
    await expect(firstPage.getByText("Live", { exact: true })).toBeVisible();

    const secondPage = await secondContext.newPage();
    await secondPage.goto(`/matches/${matchId}`);
    await expect(secondPage.getByRole("log")).toBeVisible();

    const opening = `Hello from A ${suffix}`;
    await firstPage.getByRole("textbox", { name: "Message" }).fill(opening);
    await firstPage.getByRole("textbox", { name: "Message" }).press("Enter");

    // Delivered over the socket, not by a refresh.
    await expect(secondPage.getByText(opening)).toBeVisible();
    await expect(firstPage.getByText(opening)).toBeVisible();

    const reply = `Hello back from B ${suffix}`;
    await secondPage.getByRole("textbox", { name: "Message" }).fill(reply);
    await secondPage.getByRole("textbox", { name: "Message" }).press("Enter");
    await expect(firstPage.getByText(reply)).toBeVisible();

    // Persistence: a fresh load decrypts the history from Postgres.
    await secondPage.reload();
    await expect(secondPage.getByText(opening)).toBeVisible();
    await expect(secondPage.getByText(reply)).toBeVisible();

    // And the read state settles: the conversation is no longer unread for A.
    const summary = await firstContext.request.get(
      `${BASE_URL}/api/notifications/summary`,
    );
    expect(summary.ok()).toBeTruthy();
    const payload = (await summary.json()) as { unreadMessages: number };
    expect(payload.unreadMessages).toBe(0);
  } finally {
    await firstContext.close();
    await secondContext.close();
  }
});
