import { LIFESTYLE_DIMENSIONS, type LifestyleKey } from "./constants";

/**
 * The fit test: the questionnaire a member answers to build their compatibility
 * profile.
 *
 * LEGAL: every question is about a living habit, budget, location or date.
 * Protected characteristics (race, religion, sex, gender identity, sexual
 * orientation, familial status, disability, age, nationality) are never asked
 * and can never be derived from these answers.
 *
 * Each dimension is scored from its questions (1-5, or 0-7 for
 * days-working-from-home) into the stored lifestyle value, so the existing
 * matching engine and database keep working unchanged.
 */

export interface QuestionOption {
  /** Unique within its question; used as the radio value. */
  id: string;
  label: string;
  /** Stored score for this answer, inside the dimension's min..max. */
  value: number;
}

export interface ProfileQuestion {
  id: string;
  dimension: LifestyleKey;
  prompt: string;
  help: string;
  options: readonly QuestionOption[];
}

/** Builds the five-point options shared by every dimension question. */
function scale5(
  labels: readonly [string, string, string, string, string],
): readonly QuestionOption[] {
  return labels.map((label, index) => ({ id: `q${index + 1}`, label, value: index + 1 }));
}

export const PROFILE_QUESTIONS: readonly ProfileQuestion[] = [
  {
    id: "cleanliness_dishes",
    dimension: "cleanliness",
    prompt: "Dirty dishes after dinner",
    help: "The honest version, not the one you would tell a landlord.",
    options: scale5([
      "They sit there for days",
      "Until the next morning",
      "Washed within a day",
      "Washed the same evening",
      "Washed before I sit down to eat",
    ]),
  },
  {
    id: "cleanliness_spaces",
    dimension: "cleanliness",
    prompt: "Shared spaces and your own room",
    help: "How the flat looks on a normal Tuesday.",
    options: scale5([
      "I clean when it gets bad",
      "Clutter builds up during the week",
      "Lived-in but tidy",
      "Tidy most days",
      "Everything in its place",
    ]),
  },
  {
    id: "sleep_wake",
    dimension: "sleepSchedule",
    prompt: "When you usually wake up",
    help: "Weekdays, on average.",
    options: scale5([
      "Before 6am",
      "6 to 7am",
      "7 to 9am",
      "9 to 11am",
      "After 11am",
    ]),
  },
  {
    id: "sleep_lights_out",
    dimension: "sleepSchedule",
    prompt: "Weeknight lights out",
    help: "When the room goes dark and quiet.",
    options: scale5([
      "Before 10pm",
      "10 to 11pm",
      "11pm to midnight",
      "Midnight to 1am",
      "After 1am",
    ]),
  },
  {
    id: "guests_visitors",
    dimension: "guestFrequency",
    prompt: "Friends and family visiting",
    help: "How often the doorbell rings.",
    options: scale5([
      "Practically never",
      "Once a month",
      "A few times a month",
      "Most weeks",
      "Most days",
    ]),
  },
  {
    id: "guests_overnight",
    dimension: "guestFrequency",
    prompt: "Overnight guests",
    help: "Someone staying in your room or on the sofa.",
    options: scale5(["Never", "Rarely", "Sometimes", "Often", "Regularly"]),
  },
  {
    id: "noise_mine",
    dimension: "noiseTolerance",
    prompt: "Your own music, calls and TV",
    help: "How much sound you make at home.",
    options: scale5([
      "Headphones only",
      "Low volume",
      "Normal volume",
      "Loud sometimes",
      "Loud most of the time",
    ]),
  },
  {
    id: "noise_theirs",
    dimension: "noiseTolerance",
    prompt: "Noise from the people you live with",
    help: "What you can actually live with.",
    options: scale5([
      "I need silence to function",
      "Quiet most of the time",
      "Some noise is fine",
      "I barely notice it",
      "Does not bother me at all",
    ]),
  },
  {
    id: "wfh_days",
    dimension: "wfhDays",
    prompt: "Days a week you work or study from home",
    help: "Days you are home during working hours.",
    options: [0, 1, 2, 3, 4, 5, 6, 7].map((days) => ({
      id: `d${days}`,
      label: days === 0 ? "None — I am out" : `${days} day${days === 1 ? "" : "s"}`,
      value: days,
    })),
  },
  {
    id: "temperature_room",
    dimension: "temperaturePref",
    prompt: "Your room's AC or fan",
    help: "When you are the one holding the remote.",
    options: scale5([
      "Cold — AC on high",
      "Cool",
      "Balanced",
      "Warm",
      "I barely use it",
    ]),
  },
  {
    id: "cooking_how_often",
    dimension: "cookingFrequency",
    prompt: "Cooking at home",
    help: "Anything beyond tea and toast counts.",
    options: scale5([
      "Rarely",
      "A few times a week",
      "Most days",
      "Every day",
      "Every meal",
    ]),
  },
  {
    id: "cooking_kitchen_use",
    dimension: "cookingFrequency",
    prompt: "How much of the kitchen you use",
    help: "Prep, pans and all the dishes that come with them.",
    options: scale5([
      "Just the kettle",
      "Quick meals",
      "One proper meal a day",
      "Most meals, some prep",
      "Full meal prep, several dishes",
    ]),
  },
  {
    id: "shared_meals_together",
    dimension: "sharedMeals",
    prompt: "Eating together",
    help: "Dinner at the same table versus dinner in your room.",
    options: scale5([
      "Separately, always",
      "Occasionally",
      "Sometimes",
      "Most evenings",
      "Every day",
    ]),
  },
  {
    id: "shared_meals_groceries",
    dimension: "sharedMeals",
    prompt: "Groceries",
    help: "How the kitchen budget is split.",
    options: scale5([
      "Fully separate",
      "Mostly separate",
      "Some shared staples",
      "Mostly shared",
      "One shared kitchen budget",
    ]),
  },
] as const;

export const PROFILE_QUESTION_COUNT = PROFILE_QUESTIONS.length;

/** Answers keyed by question id, with the chosen option id as the value. */
export type ProfileAnswers = Record<string, string>;

const DIMENSION_BY_KEY = new Map(
  LIFESTYLE_DIMENSIONS.map((dimension) => [dimension.key, dimension]),
);

/** The stored value for one answer, or null when it does not belong to the question. */
export function answerValue(question: ProfileQuestion, optionId: string): number | null {
  const option = question.options.find((candidate) => candidate.id === optionId);
  return option ? option.value : null;
}

/** Question ids that still need an answer. */
export function missingQuestionIds(answers: ProfileAnswers): string[] {
  return PROFILE_QUESTIONS.filter((question) => {
    const optionId = answers[question.id];
    return !optionId || answerValue(question, optionId) === null;
  }).map((question) => question.id);
}

/**
 * Turns answers into the eight stored lifestyle values by averaging each
 * dimension's questions, rounding to the nearest integer and clamping to the
 * dimension's range. A dimension with no answers falls back to its midpoint so
 * a partially answered profile is still a valid vector (the UI requires every
 * question, so this only guards against corrupt input).
 */
export function answersToLifestyle(answers: ProfileAnswers): Record<LifestyleKey, number> {
  const totals = new Map<LifestyleKey, { sum: number; count: number }>();

  for (const question of PROFILE_QUESTIONS) {
    const optionId = answers[question.id];
    if (!optionId) continue;
    const value = answerValue(question, optionId);
    if (value === null) continue;
    const current = totals.get(question.dimension) ?? { sum: 0, count: 0 };
    current.sum += value;
    current.count += 1;
    totals.set(question.dimension, current);
  }

  const result = {} as Record<LifestyleKey, number>;
  for (const dimension of LIFESTYLE_DIMENSIONS) {
    const total = totals.get(dimension.key);
    const raw = total && total.count > 0 ? total.sum / total.count : (dimension.min + dimension.max) / 2;
    const rounded = Math.round(raw);
    result[dimension.key] = Math.min(dimension.max, Math.max(dimension.min, rounded));
  }
  return result;
}

/** The option that best represents a stored value (for editing an existing profile). */
export function optionForValue(
  question: ProfileQuestion,
  value: number,
): QuestionOption | undefined {
  let best: QuestionOption | undefined;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const option of question.options) {
    const distance = Math.abs(option.value - value);
    if (distance < bestDistance) {
      best = option;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * Reconstructs answers from stored lifestyle values so someone editing their
 * profile sees the closest answer selected instead of a blank test.
 */
export function preselectAnswers(
  lifestyle: Partial<Record<LifestyleKey, number>> | null | undefined,
): ProfileAnswers {
  const answers: ProfileAnswers = {};
  if (!lifestyle) return answers;

  for (const question of PROFILE_QUESTIONS) {
    const value = lifestyle[question.dimension];
    if (typeof value !== "number" || !Number.isFinite(value)) continue;
    const option = optionForValue(question, value);
    if (option) answers[question.id] = option.id;
  }
  return answers;
}

/** Questions grouped by dimension, in display order. */
export function questionsByDimension(): Array<{
  dimension: NonNullable<ReturnType<typeof DIMENSION_BY_KEY.get>>;
  questions: ProfileQuestion[];
}> {
  const groups: Array<{
    dimension: NonNullable<ReturnType<typeof DIMENSION_BY_KEY.get>>;
    questions: ProfileQuestion[];
  }> = [];

  for (const dimension of LIFESTYLE_DIMENSIONS) {
    const questions = PROFILE_QUESTIONS.filter(
      (question) => question.dimension === dimension.key,
    );
    if (questions.length > 0) groups.push({ dimension, questions });
  }
  return groups;
}
