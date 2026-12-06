import { expect, type BrowserContext } from "@playwright/test";

/**
 * E2E helpers.
 *
 * The suite creates its own accounts through the real email-OTP flow (in local
 * development the API echoes the code), so it needs no seed data and no demo
 * users. Requires the local stack: Postgres + API :4000 + web :3000.
 */

export const BASE_URL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000";

export function uniqueSuffix(): string {
  return `${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 5)}`;
}

export interface TestAccount {
  userId: string;
  email: string;
  displayName: string;
  csrf: string;
}

export interface ProfileOptions {
  displayName: string;
  budgetMin?: number;
  budgetMax?: number;
  moveInInDays?: number;
  cleanliness?: number;
  smoker?: boolean;
  petsAllowed?: boolean;
  location?: { lat: number; lng: number };
}

const DEFAULT_PROFILE = {
  budgetMin: 20_000,
  budgetMax: 32_000,
  leaseMonths: 11,
  cleanliness: 4,
  sleepSchedule: 2,
  guestFrequency: 2,
  noiseTolerance: 2,
  wfhDays: 3,
  temperaturePref: 3,
  cookingFrequency: 4,
  sharedMeals: 3,
  petsAllowed: true,
  smoker: false,
  location: { lat: 12.9784, lng: 77.6408 },
};

/** Signs in (creating the account if needed) and leaves the session cookies in the context. */
export async function signIn(
  context: BrowserContext,
  email: string,
): Promise<{ userId: string; csrf: string }> {
  const send = await context.request.post(`${BASE_URL}/api/auth/otp/send`, {
    data: { email },
    headers: { origin: BASE_URL },
  });
  expect(send.ok(), `otp/send failed: ${send.status()} ${await send.text()}`).toBeTruthy();
  const { devCode } = (await send.json()) as { devCode?: string };
  expect(devCode, "the development OTP provider must echo the code").toBeTruthy();

  const verify = await context.request.post(`${BASE_URL}/api/auth/otp/verify`, {
    data: { email, token: devCode },
    headers: { origin: BASE_URL },
  });
  expect(verify.ok(), `otp/verify failed: ${verify.status()} ${await verify.text()}`).toBeTruthy();
  const payload = (await verify.json()) as { user: { id: string } };

  const csrf =
    (await context.cookies(BASE_URL)).find((cookie) => cookie.name === "nestly_csrf")?.value ?? "";
  expect(csrf).not.toBe("");

  return { userId: payload.user.id, csrf };
}

/** Creates an account with a complete, matchable profile. */
export async function createAccount(
  context: BrowserContext,
  email: string,
  options: ProfileOptions,
): Promise<TestAccount> {
  const { userId, csrf } = await signIn(context, email);
  const headers = { origin: BASE_URL, "x-csrf-token": csrf };

  const profile = {
    ...DEFAULT_PROFILE,
    ...(options.cleanliness !== undefined ? { cleanliness: options.cleanliness } : {}),
    ...(options.smoker !== undefined ? { smoker: options.smoker } : {}),
    ...(options.petsAllowed !== undefined ? { petsAllowed: options.petsAllowed } : {}),
    ...(options.location ? { location: options.location } : {}),
    budgetMin: options.budgetMin ?? DEFAULT_PROFILE.budgetMin,
    budgetMax: options.budgetMax ?? DEFAULT_PROFILE.budgetMax,
    moveInDate: new Date(
      Date.now() + (options.moveInInDays ?? 7) * 24 * 60 * 60 * 1000,
    ).toISOString(),
  };

  const put = await context.request.put(`${BASE_URL}/api/profile/me`, {
    data: profile,
    headers,
  });
  expect(put.ok(), `profile PUT failed: ${put.status()} ${await put.text()}`).toBeTruthy();

  const patch = await context.request.patch(`${BASE_URL}/api/profile/me`, {
    data: {
      displayName: options.displayName,
      bio: "Quiet, tidy, cooks most evenings.",
      location: profile.location,
    },
    headers,
  });
  expect(patch.ok(), `profile PATCH failed: ${patch.status()} ${await patch.text()}`).toBeTruthy();

  return { userId, email, displayName: options.displayName, csrf };
}

export async function like(
  context: BrowserContext,
  csrf: string,
  targetUserId: string,
): Promise<{ matched: boolean; matchId?: string }> {
  const response = await context.request.post(`${BASE_URL}/api/swipe`, {
    data: {
      targetUserId,
      direction: "LIKE",
      idempotencyKey: `e2e-${uniqueSuffix()}`,
    },
    headers: { origin: BASE_URL, "x-csrf-token": csrf },
  });
  expect(response.ok(), `swipe failed: ${response.status()} ${await response.text()}`).toBeTruthy();
  return (await response.json()) as { matched: boolean; matchId?: string };
}

/** A short unique first name, so deck assertions cannot collide with other rows. */
export function uniqueName(prefix: string, suffix: string): string {
  return `${prefix}${suffix}`.slice(0, 30);
}
