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
export const LAUNCH_MARKET = "India";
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
  "Keep your bio to how you live and what you are looking for. Do not include protected characteristics; your bio is never used for matching.";

/**
 * Neighbourhoods offered during onboarding, grouped by city. Picking one is a
 * single tap instead of finding yourself on a map, and the coordinates are
 * real so the 25 km filter works immediately. Adding a city means adding its
 * areas here and nothing else: the picker and the landing page both read this
 * list.
 */
export interface LaunchNeighbourhood {
  id: string;
  city: string;
  name: string;
  lat: number;
  lng: number;
}

export const LAUNCH_NEIGHBOURHOODS = [
  { id: "indiranagar", city: "Bengaluru", name: "Indiranagar", lat: 12.9784, lng: 77.6408 },
  { id: "koramangala", city: "Bengaluru", name: "Koramangala", lat: 12.9352, lng: 77.6245 },
  { id: "hsr-layout", city: "Bengaluru", name: "HSR Layout", lat: 12.9121, lng: 77.6446 },
  { id: "whitefield", city: "Bengaluru", name: "Whitefield", lat: 12.9698, lng: 77.75 },
  { id: "jayanagar", city: "Bengaluru", name: "Jayanagar", lat: 12.9308, lng: 77.5838 },
  { id: "malleshwaram", city: "Bengaluru", name: "Malleshwaram", lat: 13.0055, lng: 77.5692 },
  { id: "hebbal", city: "Bengaluru", name: "Hebbal", lat: 13.0358, lng: 77.597 },
  { id: "electronic-city", city: "Bengaluru", name: "Electronic City", lat: 12.8452, lng: 77.6602 },
  { id: "andheri-west", city: "Mumbai", name: "Andheri West", lat: 19.1364, lng: 72.8296 },
  { id: "bandra", city: "Mumbai", name: "Bandra", lat: 19.0596, lng: 72.8295 },
  { id: "powai", city: "Mumbai", name: "Powai", lat: 19.1197, lng: 72.9051 },
  { id: "thane", city: "Mumbai", name: "Thane", lat: 19.2183, lng: 72.9781 },
  { id: "vashi", city: "Mumbai", name: "Vashi", lat: 19.0771, lng: 72.9986 },
  { id: "saket", city: "Delhi NCR", name: "Saket", lat: 28.5245, lng: 77.2066 },
  { id: "dwarka", city: "Delhi NCR", name: "Dwarka", lat: 28.5921, lng: 77.046 },
  { id: "noida-62", city: "Delhi NCR", name: "Noida Sector 62", lat: 28.627, lng: 77.3719 },
  { id: "gurugram", city: "Delhi NCR", name: "Gurugram", lat: 28.4595, lng: 77.0266 },
  { id: "indirapuram", city: "Delhi NCR", name: "Indirapuram", lat: 28.6421, lng: 77.3716 },
  { id: "koregaon-park", city: "Pune", name: "Koregaon Park", lat: 18.5362, lng: 73.8939 },
  { id: "hinjewadi", city: "Pune", name: "Hinjewadi", lat: 18.5913, lng: 73.7389 },
  { id: "kharadi", city: "Pune", name: "Kharadi", lat: 18.5515, lng: 73.9432 },
  { id: "baner", city: "Pune", name: "Baner", lat: 18.559, lng: 73.7868 },
  { id: "gachibowli", city: "Hyderabad", name: "Gachibowli", lat: 17.4401, lng: 78.3489 },
  { id: "madhapur", city: "Hyderabad", name: "Madhapur", lat: 17.4483, lng: 78.3915 },
  { id: "kukatpally", city: "Hyderabad", name: "Kukatpally", lat: 17.4849, lng: 78.4138 },
  { id: "secunderabad", city: "Hyderabad", name: "Secunderabad", lat: 17.4399, lng: 78.4983 },
  { id: "adyar", city: "Chennai", name: "Adyar", lat: 13.0067, lng: 80.257 },
  { id: "velachery", city: "Chennai", name: "Velachery", lat: 12.975, lng: 80.221 },
  { id: "anna-nagar", city: "Chennai", name: "Anna Nagar", lat: 13.085, lng: 80.2101 },
  { id: "thoraipakkam", city: "Chennai", name: "Thoraipakkam", lat: 12.94, lng: 80.235 },
  { id: "salt-lake", city: "Kolkata", name: "Salt Lake", lat: 22.5867, lng: 88.4172 },
  { id: "ballygunge", city: "Kolkata", name: "Ballygunge", lat: 22.524, lng: 88.3653 },
  { id: "new-town", city: "Kolkata", name: "New Town", lat: 22.58, lng: 88.46 },
  { id: "navrangpura", city: "Ahmedabad", name: "Navrangpura", lat: 23.0366, lng: 72.5611 },
  { id: "satellite", city: "Ahmedabad", name: "Satellite", lat: 23.03, lng: 72.51 },
  { id: "bopal", city: "Ahmedabad", name: "Bopal", lat: 23.03, lng: 72.47 },
  { id: "malviya-nagar", city: "Jaipur", name: "Malviya Nagar", lat: 26.8537, lng: 75.812 },
  { id: "vaishali-nagar", city: "Jaipur", name: "Vaishali Nagar", lat: 26.91, lng: 75.74 },
  { id: "gomti-nagar", city: "Lucknow", name: "Gomti Nagar", lat: 26.8526, lng: 81.006 },
  { id: "hazratganj", city: "Lucknow", name: "Hazratganj", lat: 26.85, lng: 80.9462 },
  { id: "alambagh", city: "Lucknow", name: "Alambagh", lat: 26.797, lng: 80.921 },
  { id: "aliganj", city: "Lucknow", name: "Aliganj", lat: 26.8836, lng: 80.9296 },
  { id: "indira-nagar", city: "Lucknow", name: "Indira Nagar", lat: 26.8856, lng: 81.017 },
] as const satisfies readonly LaunchNeighbourhood[];

/** Cities that have at least one launch neighbourhood, in listing order. */
export const LAUNCH_CITIES = Array.from(
  new Set(LAUNCH_NEIGHBOURHOODS.map((neighbourhood) => neighbourhood.city)),
);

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
