# Job Application Filler

A local-first Chrome extension that scans the current application page, proposes profile-based answers, and fills only the answers the user approves. It never submits a form.

## Use

1. Load this folder via **chrome://extensions** → Developer mode → **Load unpacked**.
2. Open the extension's **Details** page → **Extension options**. Add your profile in the separate collapsible sections and add any optional education entries. Education stays in the browser; its data and education questions are excluded from AI requests.
3. Open an application page, click the extension, select **Scan current page**, review the proposed answers, then choose **Fill selected answers**.

The extension supports visible standard text inputs, textareas, exact-match dropdown values, reviewed radio-button selections, profile resume uploads, and optional AI suggestions. Add a PDF, DOC, or DOCX resume (up to 5 MB) in Extension options; it remains local to the browser and is attached only when you select that upload field and choose **Fill selected answers**. It does not yet handle checkboxes, custom widgets, or multi-page navigation.

## Optional AI suggestions with Ollama (free and local)

Install Ollama and download a local model. This project defaults to `qwen3:4b`, which is already downloaded on this computer. No OpenAI key or paid API is required.

Start Ollama if it is not already running, then run the local bridge:

```powershell
ollama serve
node ai-server.js
```

AI requests and suggestions are printed in the terminal running `node ai-server.js`. Request logs include the prompt, scanned questions, and profile evidence; keep the terminal output private and do not share it.

If `ollama serve` says that Ollama is already running, leave it running and start only `node ai-server.js` in another PowerShell window. To use a different downloaded model, run `$env:OLLAMA_MODEL="model-name"` before `node ai-server.js`.

Reload the extension after this update, add truthful skills, project details, and experience evidence in Extension options, scan a form, then click the AI button. The service sends only unanswered non-sensitive questions and those profile sections to the local Ollama model. Every response remains editable and requires your approval before filling.
