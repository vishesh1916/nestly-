import { expect, test } from "@playwright/test";
import { BASE_URL, signIn, uniqueSuffix } from "./helpers";

/**
 * Onboarding acceptance check: a brand-new member can build a profile from the
 * fit test alone — no photo upload, no map tile, no seed data.
 */
test("a new member completes the fit test and gets a profile", async ({ context, page }) => {
  const suffix = uniqueSuffix();
  const displayName = `Onboard${suffix}`;
  await signIn(context, `onboarding.${suffix}@example.com`);

  await page.goto("/onboarding");
  await expect(page.getByRole("heading", { name: "how do you live?" })).toBeVisible();

  // 1. Neighbourhood: one tap, no geolocation permission needed.
  await page.getByRole("button", { name: "Indiranagar", exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();

  // 2. Budget and dates.
  await page.getByLabel("Minimum budget (per month)").fill("18000");
  await page.getByLabel("Maximum budget (per month)").fill("32000");
  await page.getByRole("button", { name: "Continue" }).click();

  // 3. Fit test: answer every question by clicking its first option.
  await expect(page.getByRole("heading", { name: "the fit test" })).toBeVisible();
  await page.evaluate(() => {
    const seen = new Set<string>();
    for (const input of Array.from(
      document.querySelectorAll<HTMLInputElement>('input[type="radio"][name]'),
    )) {
      if (seen.has(input.name)) continue;
      seen.add(input.name);
      input.closest("label")?.click();
    }
  });
  await expect(page.getByText(/\d+ \/ \d+/)).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();

  // 4. Name only — the photo stays optional.
  await page.getByLabel("Display name").fill(displayName);
  await page.getByRole("button", { name: "Save profile" }).click();

  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole("heading", { name: displayName })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Lifestyle" })).toBeVisible();
  await expect(page.getByText("The basics")).toBeVisible();

  const profile = await context.request.get(`${BASE_URL}/api/profile/me`);
  expect(profile.ok()).toBeTruthy();
  const payload = (await profile.json()) as {
    profileComplete: boolean;
    compatibility: { cleanliness: number; location: { lat: number } | null } | null;
  };
  expect(payload.profileComplete).toBe(true);
  expect(payload.compatibility?.cleanliness).toBeGreaterThanOrEqual(1);
  expect(payload.compatibility?.location).not.toBeNull();
});
