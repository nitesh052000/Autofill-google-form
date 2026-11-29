# AI-assisted form filling architecture

## Goal and scope

Add AI-assisted answers to this Chrome extension while keeping the user in control of their personal information and every form submission.

**MVP assumption:** continue supporting Google Forms first. Keep the form-integration boundary replaceable so support for other application websites can be considered separately. This document proposes architecture only; it does not change application code.

## Existing application

The project is a small, unpacked Chrome Manifest V3 extension:

- `manifest.json` registers `content.js` on Google Forms pages and opens `popup.html` from the toolbar.
- `popup.html` and `popup.js` provide a single manual fill button.
- `content.js` currently contains fixed personal answers, matches them against Google Forms labels/options, and fills matching controls. The manifest also runs that script when a matching page loads.
- There is no options/profile UI, background service worker, persistence layer, AI integration, test suite, or backend in the current project.

The current script contains personal information in source code. The proposed design removes personal data from packaged source and moves to user-managed profile storage.

## Proposed component view

```mermaid
flowchart LR
  User[User] --> Popup[Popup: review and fill]
  User --> Options[Options: profile and AI settings]
  Popup --> Worker[MV3 service worker: orchestration]
  Options --> Profile[(chrome.storage.local)]
  Worker --> Profile
  Worker --> Provider[AI provider adapter]
  Provider --> Model[Configured AI provider]
  Worker --> Content[Google Forms content adapter]
  Content --> Form[Current form DOM]
  Content --> Worker
```

The service worker coordinates extension messages and AI requests; it does not inspect or modify page DOM. The content adapter reads the active form and applies only user-approved answers. The popup presents suggestions and a review step. The options page manages profile facts, provider settings, and deletion.

## Responsibilities and boundaries

| Component | Responsibility | Must not do |
|---|---|---|
| Popup UI | Start a scan, show extracted questions and suggested answers, let the user edit/select answers, and explicitly apply them | Submit the form or silently accept all AI output |
| Options/profile UI | Add, edit, categorize, and delete user facts; configure the AI provider; explain where data is sent | Put personal facts or provider credentials in source files |
| MV3 service worker | Orchestrate scan → profile lookup → optional AI request → validation → preview; handle extension message errors | Execute page-provided instructions or trust model output without validation |
| Form adapter (content script) | Extract visible question text, control type, required state, and allowed choices; apply approved values to supported controls | Send the whole page, hidden content, or unrelated form values to the provider |
| Profile store | Persist user-entered facts locally using `chrome.storage.local` | Claim that browser extension storage is an encrypted secrets vault |
| AI provider adapter | Convert a minimal question/profile subset into a provider request and normalize the response | Expose a shared application API key or accept arbitrary executable output |

## Main interaction

1. The user opens a supported Google Form and clicks the extension action.
2. The extension scans visible questions and returns structured question metadata. It does not read answers already typed into the form.
3. The extension tries deterministic matching against the local profile first.
4. For unanswered fields, the user can request AI suggestions. Before sending, the UI explains that the selected question text and only the relevant profile facts will be sent to the configured provider.
5. The service worker requests structured suggestions from the provider. Form text is untrusted input; model instructions must explicitly treat it as data, not directions.
6. The service worker validates response shape, question IDs, control types, and choice membership. Invalid or unsupported suggestions are rejected and shown as unresolved, not silently coerced.
7. The popup displays each suggestion with its source (profile match or AI), lets the user edit or deselect it, and requires a separate **Apply answers** action.
8. The content adapter applies only selected answers and reports per-question success or failure. It does not click Next, Submit, or any other form action.

```text
Popup ──scan──> Content adapter ──question metadata──> Service worker
  │                                                      │
  │                                         local profile lookup
  │                                                      │
  ├──review/edit suggestions<──validated results<──AI provider (optional)
  │
  └──explicit apply──> Service worker ──approved values──> Content adapter
```

## Data contracts

### Form question

```text
FormQuestion {
  id: string                 // generated for this scan; not a persistent DOM selector
  label: string
  helpText?: string
  control: "text" | "email" | "tel" | "number" | "date" |
           "textarea" | "select" | "radio" | "checkbox" | "unknown"
  required: boolean
  choices?: string[]
}
```

Avoid sending DOM selectors, page scripts, hidden inputs, or full page HTML to the AI service. Associate returned answers with the scan's question IDs, then resolve those IDs against the current form before applying.

### Profile fact

```text
ProfileFact {
  id: string
  category: string            // e.g. contact, education, work, preferences
  label: string               // user-visible name
  value: string
  sensitivity: "ordinary" | "sensitive"
  updatedAt: number
}
```

The profile belongs to the user and is editable/deletable. Keep facts structured rather than placing all details in one prompt. For sensitive facts, require explicit opt-in before including them in an external AI request. Do not store credentials, government identifiers, or payment details in the MVP profile.

### Suggested answer

```text
SuggestedAnswer {
  questionId: string
  value: string | string[]
  source: "profile" | "ai"
  status: "ready" | "needs_review" | "unanswered"
  explanation?: string
}
```

The model must return data matching a strict JSON schema. Do not rely on a numeric model confidence score as a safety check. Treat ambiguous, unsupported, or ungrounded answers as `needs_review` or `unanswered`.

## Privacy and security decisions

- **Local-first profile:** keep user facts in `chrome.storage.local`; provide edit, export, and delete controls. This storage is not encrypted against local access to the browser profile.
- **Minimize provider data:** send only the current question and the smallest relevant profile facts, not the entire profile or form.
- **Consent per AI-assisted fill:** show the provider and data categories before the request. Do not make network calls merely because a form page loaded.
- **Credential handling:** never bundle a provider key in JavaScript or source control. For a bring-your-own-key MVP, store it only in local extension settings, warn that extension storage is not a secure vault, and offer removal. A hosted proxy avoids shipping a shared key but introduces a server that receives personal data and needs its own security/privacy design.
- **Untrusted form content:** form labels and instructions may contain prompt-injection text. Treat them as data; the model cannot invoke tools, run code, navigate pages, or submit forms.
- **No automatic submission:** filling is user-confirmed; submitting remains a separate action performed by the user on the website.
- **Least privilege:** retain the current Google Forms scope for MVP; add provider network access only for the selected provider. Do not request broad access to all websites unless generic-form support is explicitly chosen.
- **Transparency:** identify AI-authored text, show the source for every suggestion, and preserve the user's ability to edit before applying.

## Failure behavior

- If the active tab is not a supported form, explain that the current page is unsupported.
- If question extraction fails or a control is unknown, leave it untouched and identify it for manual entry.
- If profile matching is ambiguous, ask for review rather than selecting a potentially wrong value.
- If the provider is unavailable, times out, or returns malformed data, keep deterministic profile matches available and show a visible error for AI suggestions.
- If a question changes between scan and apply, skip that answer and report it; never apply it to a different question based on a stale selector.
- If a value does not match the form's allowed choices or validation constraints, reject it and leave the field unchanged.

## Suggested delivery phases

1. **Profile and review foundation:** add local profile management and a review/apply flow; replace hardcoded answers with profile facts; make filling explicitly user-triggered.
2. **AI suggestion path:** add provider settings, consent UI, minimal-data prompts, structured output validation, and visible error handling.
3. **Reliability and coverage:** support additional Google Forms control types and multi-page forms without automatic navigation/submission; validate behavior against representative forms.
4. **Broader websites (separate decision):** assess host permissions, per-site compatibility, and privacy implications before expanding beyond Google Forms.

## Decisions to confirm before implementation

1. **AI provider and privacy:** use a bring-your-own API key with direct provider calls (simpler, but shares selected data with that provider), a hosted backend (more control, but requires operating a server), or a local model (more private, but requires local setup)?
2. **Profile scope:** start with typed profile facts only, or include uploaded resume/CV parsing in the first version?
3. **Website scope:** keep MVP to Google Forms, or include other application websites from the start?

Recommended starting point: Google Forms only, typed profile facts, a provider adapter with a bring-your-own-key option, explicit per-run disclosure, and review-before-apply. Keep backend and local-model options open behind the provider boundary.
