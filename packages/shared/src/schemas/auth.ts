import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(254)
  .email("Enter a valid email address");

export const otpSendSchema = z
  .object({
    email: emailSchema,
  })
  .strict();

export const otpVerifySchema = z
  .object({
    email: emailSchema,
    token: z
      .string()
      .trim()
      .regex(/^\d{6}$/, "Enter the 6-digit code from your email"),
  })
  .strict();

/**
 * Google Identity Services hands the browser a signed ID token (`credential`).
 * The API verifies it against Google's JWKS; the token never becomes a session.
 */
export const googleCredentialSchema = z
  .object({
    credential: z.string().min(20).max(4096),
  })
  .strict();

export type OtpSendInput = z.infer<typeof otpSendSchema>;
export type OtpVerifyInput = z.infer<typeof otpVerifySchema>;
export type GoogleCredentialInput = z.infer<typeof googleCredentialSchema>;
