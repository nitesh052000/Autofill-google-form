import test from "node:test";
import assert from "node:assert/strict";
import { eligibleAiQuestions, normalizeAiSuggestions } from "../extension/shared/question-policy.js";

test("excludes answered, sensitive, and education questions from AI requests", () => {
  const questions = [
    { id: "1", label: "Describe your project", value: "" },
    { id: "2", label: "What is your age?", value: "" },
    { id: "3", label: "What degree did you earn?", value: "" },
    { id: "4", label: "Describe your experience", value: "Already answered" }
  ];
  assert.deepEqual(eligibleAiQuestions(questions).map(question => question.id), ["1"]);
});

test("normalizes only known suggestions and exact allowed radio choices", () => {
  const questions = [
    { id: "radio", control: "radio", choices: [{ value: "JavaScript" }, { value: "Python" }] },
    { id: "text", control: "text" }
  ];
  const normalized = normalizeAiSuggestions(questions, [
    { id: "radio", status: "ready", answer: "javascript", evidence: "Listed skill" },
    { id: "text", status: "ready", answer: "  Built a project.  ", evidence: "Project evidence" },
    { id: "radio", status: "ready", answer: "TypeScript" },
    { id: "unknown", status: "ready", answer: "Ignored" }
  ]);
  assert.deepEqual(normalized, [
    { id: "radio", answer: "JavaScript", evidence: "Listed skill" },
    { id: "text", answer: "Built a project.", evidence: "Project evidence" }
  ]);
});
