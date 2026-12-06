/**
 * Product + policy constants.
 *
 * LEGAL: Everything in this file describes *living preferences, budget, location
 * and dates*. Do not add protected characteristics (race, colour, national
 * origin, religion, sex, gender identity, sexual orientation, familial status,
 * disability, age) to this list — they may not be collected or used for
 * matching. See https://www.hud.gov/ (Roommate.com, Fair Housing Act).
 */

export const APP_NAME = "Nestly";
export const APP_TAGLINE = "Find a flatmate who actually fits how you live.";
export const LAUNCH_MARKET = "Bengaluru, India";
export const CURRENCY = {
  code: "INR",
  symbol: "\u20B9",
  locale: "en-IN",
} as const;

/** Legal disclaimer shown on every profile card, deck card and listing. */
export const DISCLAIMER =
  "We match on living preferences only. We do not discriminate based on protected characteristics.";

/** Shown next to the bio field during onboarding. */
export const BIO_WARNING =
  "Keep your bio to how you live and what you are looking for. Do not include protected characteristics \u2014 we never use your bio for matching.";

/**
 * Launch-city neighbourhoods offered during onboarding. Picking one is a
 * single tap instead of finding yourself on a map, and the coordinates are
 * real so the 25 km filter works immediately.
 */
export interface LaunchNeighbourhood {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export const LAUNCH_NEIGHBOURHOODS = [
  { id: "indiranagar", name: "Indiranagar", lat: 12.9784, lng: 77.6408 },
  { id: "koramangala", name: "Koramangala", lat: 12.9352, lng: 77.6245 },
  { id: "hsr-layout", name: "HSR Layout", lat: 12.9121, lng: 77.6446 },
  { id: "jayanagar", name: "Jayanagar", lat: 12.9308, lng: 77.5838 },
  { id: "malleshwaram", name: "Malleshwaram", lat: 13.0055, lng: 77.5692 },
  { id: "rajajinagar", name: "Rajajinagar", lat: 12.9916, lng: 77.552 },
  { id: "hebbal", name: "Hebbal", lat: 13.0358, lng: 77.597 },
  { id: "whitefield", name: "Whitefield", lat: 12.9698, lng: 77.75 },
  { id: "marathahalli", name: "Marathahalli", lat: 12.9591, lng: 77.6974 },
  { id: "bellandur", name: "Bellandur", lat: 12.9255, lng: 77.6787 },
  { id: "electronic-city", name: "Electronic City", lat: 12.8452, lng: 77.6602 },
  { id: "yelahanka", name: "Yelahanka", lat: 13.1007, lng: 77.5963 },
] as const satisfies readonly LaunchNeighbourhood[];

/** Stage 1 matching constants. */
export const DISCOVERY_RADIUS_METERS = 25_000; // 25 km
export const MOVE_IN_WINDOW_DAYS = 30;
export const MIN_LEASE_OVERLAP_MONTHS = 6;

/** Discovery deck sizing. */
export const DECK_DEFAULT_LIMIT = 10;
export const DECK_MAX_LIMIT = 25;
/** Candidates fetched per requested card before scoring, so ranking has choice. */
export const DECK_CANDIDATE_OVERSCAN = 4;

/** Abuse limits. */
export const SWIPE_DAILY_LIMIT = 200;
export const REPORTS_BEFORE_AUTO_PAUSE = 3;
export const MAX_BIO_LENGTH = 500;
export const DECK_BIO_PREVIEW_LENGTH = 120;
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

/** Chat. */
export const MAX_MESSAGE_LENGTH = 2_000;
export const CHAT_HISTORY_LIMIT = 50;
export const CHAT_PREVIEW_LENGTH = 80;
/** Pub/Sub channel for one match's live messages. */
export const chatChannel = (matchId: string) => `chat:match:${matchId}`;

/** Cookie names (kept here so web + api cannot drift). */
export const SESSION_COOKIE_NAME = "nestly_session";
export const CSRF_COOKIE_NAME = "nestly_csrf";
export const CSRF_HEADER_NAME = "x-csrf-token";

export interface LifestyleDimension {
  key: string;
  label: string;
  /** Short plain-language explanation used on the onboarding slider. */
  help: string;
  /** Label for the low end of the slider. */
  lowLabel: string;
  /** Label for the high end of the slider. */
  highLabel: string;
  min: number;
  max: number;
}

/**
 * The eight compatibility dimensions. These are living habits only.
 * LEGAL: do not add protected traits to this array.
 */
export const LIFESTYLE_DIMENSIONS = [
  {
    key: "cleanliness",
    label: "Cleanliness",
    help: "How tidy you keep shared spaces.",
    lowLabel: "Relaxed",
    highLabel: "Spotless",
    min: 1,
    max: 5,
  },
  {
    key: "sleepSchedule",
    label: "Sleep schedule",
    help: "When you are usually awake.",
    lowLabel: "Early bird",
    highLabel: "Night owl",
    min: 1,
    max: 5,
  },
  {
    key: "guestFrequency",
    label: "Guests over",
    help: "How often friends or family visit.",
    lowLabel: "Rarely",
    highLabel: "Most days",
    min: 1,
    max: 5,
  },
  {
    key: "noiseTolerance",
    label: "Noise tolerance",
    help: "How much sound you are comfortable with at home.",
    lowLabel: "Need quiet",
    highLabel: "Don't mind noise",
    min: 1,
    max: 5,
  },
  {
    key: "wfhDays",
    label: "Days working from home",
    help: "Days per week you are at home during working hours.",
    lowLabel: "0 days",
    highLabel: "7 days",
    min: 0,
    max: 7,
  },
  {
    key: "temperaturePref",
    label: "Room temperature",
    help: "Your preferred temperature when sharing a space.",
    lowLabel: "Cooler",
    highLabel: "Warmer",
    min: 1,
    max: 5,
  },
  {
    key: "cookingFrequency",
    label: "Cooking at home",
    help: "How often you cook and use the kitchen.",
    lowLabel: "Rarely",
    highLabel: "Daily",
    min: 1,
    max: 5,
  },
  {
    key: "sharedMeals",
    label: "Shared meals",
    help: "Whether you want to eat together or keep meals separate.",
    lowLabel: "Independent",
    highLabel: "Eat together often",
    min: 1,
    max: 5,
  },
] as const satisfies readonly LifestyleDimension[];

export type LifestyleKey = (typeof LIFESTYLE_DIMENSIONS)[number]["key"];

/**
 * Stage 2 weights. Sum must be 1.0.
 * LEGAL: lifestyle dimensions only.
 */
export const MATCH_WEIGHTS: Record<LifestyleKey, number> = {
  cleanliness: 0.2,
  sleepSchedule: 0.18,
  guestFrequency: 0.15,
  noiseTolerance: 0.12,
  wfhDays: 0.1,
  temperaturePref: 0.08,
  cookingFrequency: 0.07,
  sharedMeals: 0.1,
};

/** Redis key builders. Defined once so API and workers agree on the shape. */
export const REDIS_KEYS = {
  /** SET of user ids the user liked. TTL 24h. */
  liked: (userId: string) => `swipes:${userId}:liked`,
  /** SET of user ids the user passed. TTL 24h. */
  passed: (userId: string) => `swipes:${userId}:passed`,
  /** SET of user ids who liked this user (source of truth for match detection). */
  likesReceived: (userId: string) => `likes:received:${userId}`,
  /** Daily swipe counter. */
  swipeRate: (userId: string) => `rate:swipe:${userId}`,
} as const;

export const REDIS_SWIPE_SET_TTL_SECONDS = 60 * 60 * 24;
