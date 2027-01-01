# Job Application Filler

A local-first Chrome extension that scans the current application page, proposes profile-based answers, and fills only the answers the user approves. It never submits a form.

## Use

1. Load this folder via **chrome://extensions** → Developer mode → **Load unpacked**.
2. Open the extension's **Details** page → **Extension options**. Add your profile in the separate collapsible sections and add any optional education entries. Education stays in the browser; its data and education questions are excluded from AI requests.
3. Open an application page, click the extension, select **Scan current page**, review the proposed answers, then choose **Fill selected answers**.

The extension supports visible standard text inputs, textareas, exact-match dropdown values, reviewed radio-button selections, profile resume uploads, and optional AI suggestions. Add a PDF, DOC, or DOCX resume (up to 5 MB) in Extension options; it remains local to the browser and is attached only when you select that upload field and choose **Fill selected answers**. It does not yet handle checkboxes, custom widgets, or multi-page navigation.

## Project structure

- `extension/popup/` renders scan results and collects review/approval.
- `extension/background/` coordinates the popup, current tab, profile matching, and optional AI requests.
- `extension/content/` scans form controls and fills only approved values.
- `extension/options/` edits the locally stored profile.
- `extension/shared/` contains profile and question-policy logic.
- `server/` hosts the local HTTP bridge and Gemini provider integration.

## Optional AI suggestions with Gemini

The extension sends AI requests through Gemini. Create a Gemini API key and put it in the local `.env` file in the project:

```dotenv
GEMINI_API_KEY=your-gemini-api-key
```

The `.env` file is ignored by Git. Then start the bridge:

```powershell
node server/index.js
```

The default model is `gemini-3.5-flash-lite`. To use another Gemini model available to your API key, set `GEMINI_MODEL` in `.env`:

```dotenv
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash-lite
```

The local server logs the sanitized questions sent to Gemini and the returned answer text for troubleshooting. It does not log profile evidence or the API key.

Keep the API key only in `.env` and never add it to source control or extension settings. Reload the unpacked extension after code changes, add truthful skills, project details, and experience evidence in Extension options, scan a form, then click the AI button. The local bridge sends only unanswered non-sensitive questions and those profile sections to Gemini. The selected evidence leaves your computer and is processed by Google under the Gemini API terms. Free-tier availability, quotas, and data-use terms depend on Google's current policies. Every response remains editable and requires your approval before filling.

Run the focused checks with `node --test`.
