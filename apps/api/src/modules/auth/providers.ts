import { randomInt } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { API_ERROR_CODES, APP_NAME } from "@nestly/shared";
import { AppError, errors } from "../../lib/errors";
import type { OtpProvider } from "./types";

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

interface PendingOtp {
  code: string;
  expiresAt: number;
  attempts: number;
}

/**
 * Local OTP provider. Used when Supabase env vars are absent (offline dev) and
 * by the demo-mode login. Codes are kept in memory and echoed to the API log,
 * which is safe because the server refuses to run this in production.
 */
export class DevOtpProvider implements OtpProvider {
  readonly kind = "dev" as const;
  private readonly codes = new Map<string, PendingOtp>();
  private readonly log: (message: string) => void;
  private readonly now: () => number;

  constructor(options?: { log?: (message: string) => void; now?: () => number }) {
    this.log = options?.log ?? ((message) => console.info(message));
    this.now = options?.now ?? (() => Date.now());
  }

  async send(email: string): Promise<void> {
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    this.codes.set(email, {
      code,
      expiresAt: this.now() + OTP_TTL_MS,
      attempts: 0,
    });
    this.log(`[dev-otp] ${APP_NAME} code for ${email}: ${code}`);
  }

  /** Returns the code that was issued (dev only) so the API can echo it. */
  peek(email: string): string | null {
    return this.codes.get(email)?.code ?? null;
  }

  async verify(email: string, token: string): Promise<{ accessToken?: string }> {
    const pending = this.codes.get(email);
    if (!pending) {
      throw new AppError(400, API_ERROR_CODES.VALIDATION_ERROR, "Request a new code");
    }
    if (pending.expiresAt < this.now()) {
      this.codes.delete(email);
      throw new AppError(400, API_ERROR_CODES.VALIDATION_ERROR, "That code expired");
    }
    pending.attempts += 1;
    if (pending.attempts > MAX_ATTEMPTS) {
      this.codes.delete(email);
      throw errors.forbidden("Too many incorrect attempts. Request a new code.");
    }
    if (pending.code !== token) {
      throw new AppError(400, API_ERROR_CODES.VALIDATION_ERROR, "Incorrect code");
    }
    this.codes.delete(email);
    return {};
  }
}

/** Supabase Auth email OTP provider (email OTP, no passwords). */
export function createSupabaseOtpProvider(client: SupabaseClient): OtpProvider {
  return {
    kind: "supabase",
    async send(email) {
      const { error } = await client.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: true },
      });
      if (error) {
        throw new AppError(
          503,
          API_ERROR_CODES.AUTH_UNAVAILABLE,
          "Could not send a sign-in code. Try again shortly.",
        );
      }
    },
    async verify(email, token) {
      const { data, error } = await client.auth.verifyOtp({
        email,
        token,
        type: "email",
      });
      if (error || !data.session?.access_token) {
        throw new AppError(400, API_ERROR_CODES.VALIDATION_ERROR, "Incorrect code");
      }
      return { accessToken: data.session.access_token };
    },
  };
}
