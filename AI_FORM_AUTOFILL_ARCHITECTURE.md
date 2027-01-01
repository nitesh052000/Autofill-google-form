# Job Application Filler architecture

## Runtime overview

The project is a Manifest V3 Chrome extension with an optional local Node.js AI bridge.
The extension is a modular monolith; the local bridge is a separate process because it
keeps the Gemini API key out of extension code and browser storage.

```mermaid
flowchart LR
  User --> Popup[Popup UI]
  User --> Options[Options UI]
  Popup --> Worker[MV3 service worker]
  Options --> Store[(chrome.storage.local)]
  Worker --> Store
  Worker --> Content[Content adapter]
  Content --> Page[Active form DOM]
  Worker --> Bridge[Local HTTP bridge]
  Bridge --> Gemini[Gemini API]
```

## Source layout

| Path | Responsibility |
|---|---|
| `manifest.json` | Extension entry points and least-privilege permissions |
| `extension/popup/` | Scan, display, edit, and approve answers |
| `extension/options/` | Edit and store profile facts and optional resume |
| `extension/background/service-worker.js` | Coordinate scans, profile matches, AI requests, and approved fills |
| `extension/content/content.js` | Read visible form fields and apply only user-approved values |
| `extension/shared/profile.js` | Profile defaults and education field definitions |
| `extension/shared/profile-matcher.js` | Deterministic matching from question labels to profile facts |
| `extension/shared/question-policy.js` | AI eligibility and response normalization |
| `server/index.js` | Local HTTP route, input bounds, and prompt construction |
| `server/config.js` | Load root `.env` and validate Gemini configuration |
| `server/gemini-provider.js` | Gemini `generateContent` transport and response parsing |
| `tests/` | Node.js unit tests for domain rules and provider response handling |

## Request flow

1. The popup asks the service worker to scan the active HTTP(S) tab.
2. The worker injects the content adapter and receives visible question metadata.
3. The worker loads profile data from `chrome.storage.local` and adds deterministic matches.
4. If the user requests AI help, the worker excludes answered, sensitive, and education questions, then sends the remaining questions and selected evidence to the local bridge.
5. The bridge validates and bounds the request, calls Gemini, and returns structured suggestions.
6. The worker accepts only suggestions for known question IDs and allowed radio choices.
7. The popup lets the user review/edit/select answers; the worker asks the content adapter to fill only those answers.
8. The extension never submits the form or navigates automatically.

## Message and data boundaries

- Popup-to-worker messages use `SCAN_FORM`, `GET_AI_SUGGESTIONS`, and `FILL_SELECTED`.
- Worker-to-content messages use `SCAN_FIELDS` and `FILL_FIELDS`.
- Profile and resume data remain in `chrome.storage.local`; resumes and education are not sent to Gemini.
- AI payloads contain only unanswered eligible question labels/choices and the skills, projects, and experience evidence needed for drafts.
- The Gemini key is read from root `.env` by the local bridge. It is not embedded in the extension or sent to the popup.
- The server logs sanitized question labels/choices and returned answer text for troubleshooting; it does not log profile evidence or the API key.

## Operational and privacy constraints

- The extension requires the local server at `127.0.0.1:8787` only when AI suggestions are requested.
- `.env` is local configuration and must remain ignored by Git. Use `.env.example` as the template.
- AI requests send selected profile evidence to Google; free-tier quotas and data-use terms are subject to Google's current policies.
- Form text is untrusted data. Model results are validated and remain reviewable and editable.
- Page scanning and filling are user-triggered. No automatic submission is allowed.

## Validation

Run focused domain and provider tests with:

```powershell
node --test
```
