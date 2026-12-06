import { describe, expect, it } from "vitest";
import { LIFESTYLE_DIMENSIONS } from "./constants";
import {
  PROFILE_QUESTION_COUNT,
  PROFILE_QUESTIONS,
  answerValue,
  answersToLifestyle,
  missingQuestionIds,
  optionForValue,
  preselectAnswers,
  questionsByDimension,
} from "./questionnaire";

describe("fit test questionnaire", () => {
  it("asks at least one question for every matching dimension", () => {
    const covered = new Set(PROFILE_QUESTIONS.map((question) => question.dimension));
    for (const dimension of LIFESTYLE_DIMENSIONS) {
      expect(covered.has(dimension.key), `${dimension.key} has no question`).toBe(true);
    }
  });

  it("keeps every option inside its dimension's range", () => {
    const ranges = new Map(
      LIFESTYLE_DIMENSIONS.map((dimension) => [
        dimension.key,
        { min: dimension.min, max: dimension.max },
      ]),
    );

    for (const question of PROFILE_QUESTIONS) {
      const range = ranges.get(question.dimension);
      expect(range, `unknown dimension ${question.dimension}`).toBeDefined();
      expect(question.options.length).toBeGreaterThanOrEqual(2);
      expect(new Set(question.options.map((option) => option.id)).size).toBe(
        question.options.length,
      );
      for (const option of question.options) {
        expect(option.value).toBeGreaterThanOrEqual(range!.min);
        expect(option.value).toBeLessThanOrEqual(range!.max);
      }
    }
  });

  it("exposes a stable question count and grouped display order", () => {
    expect(PROFILE_QUESTION_COUNT).toBe(PROFILE_QUESTIONS.length);
    const groups = questionsByDimension();
    expect(groups).toHaveLength(LIFESTYLE_DIMENSIONS.length);
    expect(groups.flatMap((group) => group.questions)).toHaveLength(PROFILE_QUESTION_COUNT);
  });

  it("scores each dimension from its answers", () => {
    const answers = Object.fromEntries(
      PROFILE_QUESTIONS.map((question) => [
        question.id,
        question.options[question.options.length - 1]!.id,
      ]),
    );
    const lifestyle = answersToLifestyle(answers);

    for (const dimension of LIFESTYLE_DIMENSIONS) {
      expect(lifestyle[dimension.key]).toBe(dimension.max);
    }
  });

  it("averages two answers in the same dimension", () => {
    const dishes = PROFILE_QUESTIONS.find((question) => question.id === "cleanliness_dishes")!;
    const spaces = PROFILE_QUESTIONS.find((question) => question.id === "cleanliness_spaces")!;
    const lifestyle = answersToLifestyle({
      [dishes.id]: dishes.options[0]!.id, // 1
      [spaces.id]: spaces.options[4]!.id, // 5
    });
    expect(lifestyle.cleanliness).toBe(3);
  });

  it("falls back to each dimension midpoint when unanswered", () => {
    const lifestyle = answersToLifestyle({});
    expect(lifestyle.cleanliness).toBe(3);
    expect(lifestyle.wfhDays).toBe(4);
  });

  it("reports unanswered and invalid questions", () => {
    expect(missingQuestionIds({})).toHaveLength(PROFILE_QUESTION_COUNT);

    const all = Object.fromEntries(
      PROFILE_QUESTIONS.map((question) => [question.id, question.options[0]!.id]),
    );
    expect(missingQuestionIds(all)).toEqual([]);
    expect(missingQuestionIds({ ...all, cleanliness_dishes: "not-an-option" })).toEqual([
      "cleanliness_dishes",
    ]);
  });

  it("rejects an option that does not belong to the question", () => {
    const question = PROFILE_QUESTIONS[0]!;
    expect(answerValue(question, "nope")).toBeNull();
    expect(answerValue(question, question.options[0]!.id)).toBe(
      question.options[0]!.value,
    );
  });

  it("preselects the closest option when editing an existing profile", () => {
    const answers = preselectAnswers({ cleanliness: 4, wfhDays: 3 });
    const dishes = PROFILE_QUESTIONS.find((question) => question.id === "cleanliness_dishes")!;
    expect(answerValue(dishes, answers[dishes.id]!)).toBe(4);

    const wfh = PROFILE_QUESTIONS.find((question) => question.id === "wfh_days")!;
    expect(answerValue(wfh, answers[wfh.id]!)).toBe(3);

    // Dimensions the member never answered stay blank so the test can ask again.
    expect(answers.sleep_wake).toBeUndefined();
  });

  it("round-trips responses through scoring and back", () => {
    const answers: Record<string, string> = {};
    for (const question of PROFILE_QUESTIONS) {
      answers[question.id] = question.options[2]!.id;
    }
    const lifestyle = answersToLifestyle(answers);
    const restored = preselectAnswers(lifestyle);
    expect(Object.keys(restored)).toHaveLength(PROFILE_QUESTION_COUNT);
    expect(answersToLifestyle(restored)).toEqual(lifestyle);
  });

  it("picks the nearest option for an in-between stored value", () => {
    const question = PROFILE_QUESTIONS.find((item) => item.id === "temperature_room")!;
    expect(optionForValue(question, 4)?.value).toBe(4);
    expect(optionForValue(question, 99)?.value).toBe(5);
  });
});
