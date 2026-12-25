export function isSensitiveQuestion(question) {
  return /\b(?:race|ethnic(?:ity)?|gender|disability|veteran|religion|age|citizen(?:ship)?|social security(?: number)?|government id(?:entification)?|date of birth)\b/i.test(question.label || "");
}

export function isEducationQuestion(question) {
  const text = `${question.label || ""} ${question.name || ""} ${question.placeholder || ""}`;
  return /\b(?:education|school|university|college|institution|degree|diploma|qualification|program(?:me)?|major|field of study|graduation|expected completion|completion date|date of completion|gpa|cgpa|coursework|honou?rs?|currently studying|currently enrolled|(?:enrollment|enrolment)(?: start)? (?:date|year)|attended from|(?:education|school|study|attendance) start (?:date|year))\b/i.test(text);
}

export function eligibleAiQuestions(questions) {
  return questions.filter(question =>
    !question.value && !isSensitiveQuestion(question) && !isEducationQuestion(question)
  );
}

export function normalizeAiSuggestions(questions, suggestions) {
  if (!Array.isArray(suggestions)) throw new Error("Gemini returned an invalid suggestions list.");
  const questionsById = new Map(questions.map(question => [question.id, question]));
  const normalized = [];
  for (const suggestion of suggestions) {
    if (!suggestion || suggestion.status !== "ready" || typeof suggestion.answer !== "string") continue;
    const question = questionsById.get(suggestion.id);
    const answer = suggestion.answer.trim();
    if (!question || !answer) continue;
    if (question.control === "radio") {
      const allowed = (question.choices || []).find(choice =>
        choice.value.trim().toLowerCase() === answer.toLowerCase()
      );
      if (!allowed) continue;
      normalized.push({ id: question.id, answer: allowed.value, evidence: String(suggestion.evidence || "") });
    } else {
      normalized.push({ id: question.id, answer: answer.slice(0, 2000), evidence: String(suggestion.evidence || "") });
    }
  }
  return normalized;
}
