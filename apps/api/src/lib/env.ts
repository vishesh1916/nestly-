import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import { z } from "zod";

/**
 * Finds the nearest .env without depending on where this module ended up.
 * That matters because the production build is a single bundle at
 * `apps/api/dist/server.js` (a different depth from `src/lib/env.ts`) and
 * because `pnpm dev` starts the API with `apps/api` as the working directory.
 * Real environment variables always win: dotenv never overrides them. With no
 * .env at all (a deployed service) this is a no-op.
 */
function loadEnvironmentFiles(): void {
  const candidates: string[] = [];
  let directory = process.cwd();

  for (let depth = 0; depth < 6; depth += 1) {
    candidates.push(resolve(directory, ".env"));
    const parent = dirname(directory);
    if (parent === directory) break;
    directory = parent;
  }

  try {
    candidates.push(resolve(fileURLToPath(new URL("../../../..", import.meta.url)), ".env"));
  } catch {
    // import.meta is unavailable in some bundlers; the walk above is enough.
  }

  for (const candidate of new Set(candidates)) {
    if (existsSync(candidate)) {
      loadEnv({ path: candidate, override: false });
    }
  }
}

loadEnvironmentFiles();

/** Treats empty strings in .env (FOO=) as "not set". */
const optionalString = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().optional(),
);

const optionalUrl = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().url().optional(),
);

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  /*
   * Hosts such as Render inject PORT and route traffic to 0.0.0.0 only, so the
   * defaults follow them instead of the local loopback.
   */
  API_HOST: z.string().default(process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1"),
  API_PORT: z.coerce
    .number()
    .int()
    .positive()
    .default(Number(process.env.PORT ?? 4000)),
  API_PUBLIC_URL: z.string().url().default("http://127.0.0.1:4000"),
  WEB_ORIGIN: z.string().url().default("http://127.0.0.1:3000"),

  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DIRECT_URL: optionalString,
  REDIS_URL: optionalString,

  SUPABASE_URL: optionalUrl,
  SUPABASE_ANON_KEY: optionalString,
  SUPABASE_SERVICE_ROLE_KEY: optionalString,
  SUPABASE_AVATAR_BUCKET: z.string().default("avatars"),

  /** OAuth 2.0 Web client id from Google Cloud Console. Enables Google sign-in. */
  GOOGLE_CLIENT_ID: optionalString,

  DEV_SESSION_SECRET: z
    .string()
    .min(16, "DEV_SESSION_SECRET must be at least 16 characters"),
  SESSION_COOKIE_NAME: z.string().default("nestly_session"),
  CSRF_COOKIE_NAME: z.string().default("nestly_csrf"),
  /** 32 bytes, base64. Required in production; derived in development. */
  MESSAGE_ENCRYPTION_KEY: optionalString,

  RATE_LIMIT_PUBLIC_PER_MINUTE: z.coerce.number().int().positive().default(100),
  RATE_LIMIT_AUTH_PER_MINUTE: z.coerce.number().int().positive().default(20),
})
  .superRefine((value, ctx) => {
    // Production must supply a real key: no silent derivation from another secret.
    if (value.NODE_ENV !== "production") return;

    // Production has no local fallbacks: email delivery and avatar storage must
    // be real services, never the development OTP echo or the local disk writer.
    const missingSupabase = [
      ["SUPABASE_URL", value.SUPABASE_URL],
      ["SUPABASE_ANON_KEY", value.SUPABASE_ANON_KEY],
      ["SUPABASE_SERVICE_ROLE_KEY", value.SUPABASE_SERVICE_ROLE_KEY],
    ].filter(([, present]) => !present);

    for (const [name] of missingSupabase) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [name as string],
        message: `${name} is required in production (email OTP and avatar storage have no local fallback)`,
      });
    }

    if (!value.MESSAGE_ENCRYPTION_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["MESSAGE_ENCRYPTION_KEY"],
        message:
          "MESSAGE_ENCRYPTION_KEY is required in production (openssl rand -base64 32)",
      });
      return;
    }

    if (Buffer.from(value.MESSAGE_ENCRYPTION_KEY, "base64").length !== 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["MESSAGE_ENCRYPTION_KEY"],
        message: "MESSAGE_ENCRYPTION_KEY must be 32 bytes, base64-encoded",
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  // Fail fast: a misconfigured API must not start and serve half-broken auth.
  throw new Error(`Invalid environment configuration:\n${details}\n\nSee .env.example.`);
}

const raw = parsed.data;

export const isProduction = raw.NODE_ENV === "production";

export const env = {
  ...raw,
  isProduction,
  supabase:
    raw.SUPABASE_URL && raw.SUPABASE_SERVICE_ROLE_KEY
      ? {
          url: raw.SUPABASE_URL,
          anonKey: raw.SUPABASE_ANON_KEY,
          serviceRoleKey: raw.SUPABASE_SERVICE_ROLE_KEY,
          avatarBucket: raw.SUPABASE_AVATAR_BUCKET,
        }
      : null,
} as const;

export type ApiEnv = typeof env;
