import { DEFAULT_PROFILE } from "../shared/profile.js";
import { profileValue } from "../shared/profile-matcher.js";
import { eligibleAiQuestions, normalizeAiSuggestions } from "../shared/question-policy.js";

const CONTENT_SCRIPT = "extension/content/content.js";
const AI_SUGGEST_URL = "https://autofill-google-form-beta.vercel.app/api/suggest";

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url?.startsWith("http")) {
    throw new Error("Open a job application website first.");
  }
  return tab;
}

async function sendContentMessage(message) {
  const tab = await activeTab();
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    files: [CONTENT_SCRIPT]
  });
  return chrome.tabs.sendMessage(tab.id, message);
}

async function scanForm() {
  const [questions, stored] = await Promise.all([
    sendContentMessage({ type: "SCAN_FIELDS" }),
    chrome.storage.local.get({ profile: DEFAULT_PROFILE, resume: null })
  ]);
  if (!Array.isArray(questions)) throw new Error("The page scan returned invalid data.");

  const profile = { ...DEFAULT_PROFILE, ...stored.profile };
  return questions.map(question => {
    const value = question.control === "radio" || question.control === "file"
      ? ""
      : profileValue(question, profile);
    const file = question.control === "file" ? stored.resume : null;
    return {
      ...question,
      value,
      file,
      selected: question.control === "file" ? Boolean(file) : Boolean(value)
    };
  });
}

async function suggestAnswers(questions) {
  if (!Array.isArray(questions)) throw new Error("Scan the page before requesting AI suggestions.");
  const eligible = eligibleAiQuestions(questions);
  if (!eligible.length) throw new Error("There are no eligible unanswered fields for AI.");

  const { profile: storedProfile } = await chrome.storage.local.get({ profile: DEFAULT_PROFILE });
  const profile = { ...DEFAULT_PROFILE, ...storedProfile };
  const requestBody = {
    questions: eligible.map(({ id, label, control, choices }) => ({
      id,
      label,
      control,
      choices: (choices || []).map(choice => choice.value)
    })),
    profile: {
      experienceEvidence: profile.experienceEvidence || "",
      skills: profile.skills || "",
      projects: profile.projects || ""
    }
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 70_000);
  let response;
  let result;
  try {
    response = await fetch(AI_SUGGEST_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody),
      signal: controller.signal
    });
    try {
      result = await response.json();
    } catch {
      throw new Error("The local AI service returned an invalid response.");
    }
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) throw new Error(result.error || "AI service failed.");
  return normalizeAiSuggestions(eligible, result.suggestions);
}

const handlers = {
  SCAN_FORM: scanForm,
  FILL_SELECTED: message => sendContentMessage({
    type: "FILL_FIELDS",
    answers: Array.isArray(message.answers) ? message.answers : []
  }),
  GET_AI_SUGGESTIONS: message => suggestAnswers(message.questions)
};

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const handler = handlers[message?.type];
  if (!handler) return;

  Promise.resolve()
    .then(() => handler(message))
    .then(data => sendResponse({ ok: true, data }))
    .catch(error => sendResponse({
      ok: false,
      error: error.message || "The extension request failed."
    }));
  return true;
});
