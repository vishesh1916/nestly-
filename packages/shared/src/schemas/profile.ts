import { z } from "zod";
import { MAX_BIO_LENGTH } from "../constants";
import { geoPointSchema, isoDateTimeSchema, sanitizePlainText } from "./common";

/**
 * LEGAL: This schema is the *only* accepted shape for onboarding/matching data.
 * It is a whitelist (.strict()) of living habits, budget, location and dates.
 * Any attempt to post race, religion, sex, gender identity, sexual orientation,
 * familial status, disability or age is rejected by validation — those fields
 * may never enter the database because they may never be used for matching.
 */

/** 1-5 ordinal lifestyle scales. Values are validated, never inferred from text. */
const lifestyleScale = z.number().int().min(1).max(5);

export const lifestyleSchema = z.object({
  cleanliness: lifestyleScale,
  sleepSchedule: lifestyleScale,
  guestFrequency: lifestyleScale,
  noiseTolerance: lifestyleScale,
  /** 0-7 days per week. */
  wfhDays: z.number().int().min(0).max(7),
  temperaturePref: lifestyleScale,
  cookingFrequency: lifestyleScale,
  /** Added 8th lifestyle dimension — carries the 0.10 "remaining" weight. */
  sharedMeals: lifestyleScale,
});

export type LifestyleValues = z.infer<typeof lifestyleSchema>;

export const compatibilityProfileSchema = z
  .object({
    budgetMin: z.number().int().min(0).max(10_000_000),
    budgetMax: z.number().int().min(0).max(10_000_000),
    moveInDate: isoDateTimeSchema,
    leaseMonths: z.number().int().min(1).max(60),
    ...lifestyleSchema.shape,
    smoker: z.boolean(),
    petsAllowed: z.boolean(),
    /** Home location. Stored on User.location as PostGIS geography. */
    location: geoPointSchema,
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.budgetMin > value.budgetMax) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["budgetMax"],
        message: "Maximum budget must be greater than or equal to the minimum",
      });
    }
    const yearAhead = Date.now() + 365 * 24 * 60 * 60 * 1000;
    if (value.moveInDate.getTime() > yearAhead) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["moveInDate"],
        message: "Move-in date must be within the next 12 months",
      });
    }
  });

export type CompatibilityProfileInput = z.infer<typeof compatibilityProfileSchema>;

/**
 * Basics that live on User rather than CompatibilityProfile.
 * Bio is stored as plain text and is NEVER parsed into match filters (LEGAL).
 */
export const profileBasicsSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(40, "Name must be 40 characters or fewer"),
    bio: z
      .string()
      .transform((value) => sanitizePlainText(value, MAX_BIO_LENGTH))
      .refine((value) => value.length <= MAX_BIO_LENGTH, {
        message: `Bio must be ${MAX_BIO_LENGTH} characters or fewer`,
      })
      .optional(),
    location: geoPointSchema.optional(),
  })
  .strict();

export type ProfileBasicsInput = z.infer<typeof profileBasicsSchema>;

