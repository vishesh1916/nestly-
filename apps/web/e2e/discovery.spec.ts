import { expect, test } from "@playwright/test";
import { BASE_URL, createAccount, like, uniqueName, uniqueSuffix } from "./helpers";

/**
 * Discovery acceptance checks. Each test creates its own members through the
 * real OTP flow, so nothing here depends on seeded demo data.
 */

interface DeckPayload {
  candidates: Array<{ userId: string; displayName: string }>;
}

test("a blocked member never appears in the deck", async ({ browser }) => {
  const suffix = uniqueSuffix();
  const viewerContext = await browser.newContext({ baseURL: BASE_URL });
  const targetContext = await browser.newContext({ baseURL: BASE_URL });

  try {
    const viewer = await createAccount(viewerContext, `viewer.${suffix}@example.com`, {
      displayName: `Viewer ${suffix}`,
    });
    const targetName = uniqueName("Blocked", suffix);
    const target = await createAccount(targetContext, `target.${suffix}@example.com`, {
      displayName: targetName,
    });

    const page = await viewerContext.newPage();

    const beforeResponse = await viewerContext.request.get(
      `${BASE_URL}/api/discovery/deck?limit=25`,
    );
    expect(beforeResponse.ok()).toBeTruthy();
    const before = (await beforeResponse.json()) as DeckPayload;
    expect(before.candidates.map((candidate) => candidate.userId)).toContain(target.userId);

    const blockResponse = await viewerContext.request.post(`${BASE_URL}/api/blocks`, {
      data: { blockedId: target.userId },
      headers: { origin: BASE_URL, "x-csrf-token": viewer.csrf },
    });
    expect(blockResponse.ok()).toBeTruthy();

    const afterResponse = await viewerContext.request.get(
      `${BASE_URL}/api/discovery/deck?limit=25`,
    );
    const after = (await afterResponse.json()) as DeckPayload;
    expect(after.candidates.map((candidate) => candidate.userId)).not.toContain(target.userId);

    // The UI must never render them either.
    await page.goto("/discovery");
    await expect(page.locator("h2", { hasText: targetName })).toHaveCount(0);

    // Leave the pair reusable if the suite runs again.
    const unblock = await viewerContext.request.delete(
      `${BASE_URL}/api/blocks/${target.userId}`,
      { headers: { origin: BASE_URL, "x-csrf-token": viewer.csrf } },
    );
    expect(unblock.ok()).toBeTruthy();
  } finally {
    await viewerContext.close();
    await targetContext.close();
  }
});

test("two smokers on the same budget still see each other", async ({ browser }) => {
  const suffix = uniqueSuffix();
  const aContext = await browser.newContext({ baseURL: BASE_URL });
  const bContext = await browser.newContext({ baseURL: BASE_URL });

  try {
    // Both smoke: the smoking dealbreaker is one-way, so a smoker must still be
    // shown another smoker instead of demanding a non-smoking candidate.
    await createAccount(aContext, `smoke-a.${suffix}@example.com`, {
      displayName: `Smoke A ${suffix}`,
      smoker: true,
    });
    const nameB = uniqueName("Smoke B", suffix);
    const b = await createAccount(bContext, `smoke-b.${suffix}@example.com`, {
      displayName: nameB,
      smoker: true,
    });

    const response = await aContext.request.get(`${BASE_URL}/api/discovery/deck?limit=25`);
    expect(response.ok()).toBeTruthy();
    const deck = (await response.json()) as DeckPayload;
    expect(deck.candidates.map((candidate) => candidate.userId)).toContain(b.userId);
  } finally {
    await aContext.close();
    await bContext.close();
  }
});

test("a mutual like opens the it's-a-match modal", async ({ browser }) => {
  const suffix = uniqueSuffix();
  const viewerContext = await browser.newContext({ baseURL: BASE_URL });
  const counterpartContext = await browser.newContext({ baseURL: BASE_URL });

  try {
    const viewer = await createAccount(viewerContext, `mutual-a.${suffix}@example.com`, {
      displayName: `Viewer ${suffix}`,
    });
    const counterpartName = uniqueName("Mutual", suffix);
    const counterpart = await createAccount(
      counterpartContext,
      `mutual-b.${suffix}@example.com`,
      { displayName: counterpartName },
    );

    // The other person likes first, so the viewer's like completes the match.
    await like(counterpartContext, counterpart.csrf, viewer.userId);

    const page = await viewerContext.newPage();
    await page.goto("/discovery");
    await expect(page.getByRole("heading", { name: "your deck" })).toBeVisible();

    const card = page.locator("h2", { hasText: counterpartName });
    for (let index = 0; index < 25; index += 1) {
      if ((await card.count()) > 0) break;
      const pass = page.getByRole("button", { name: "Pass on this profile" });
      if ((await pass.count()) === 0) break;
      await pass.click();
      await page.waitForTimeout(400);
    }

    await expect(card).toBeVisible();
    await page.getByRole("button", { name: "Like this profile" }).click();

    const dialog = page.getByRole("dialog", { name: /it's a match/i });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(counterpartName);
    await expect(dialog.getByRole("link", { name: /say hello/i })).toBeVisible();
  } finally {
    await viewerContext.close();
    await counterpartContext.close();
  }
});
