# Job Application Filler

A local-first Chrome extension that scans the current application page, proposes profile-based answers, and fills only the answers the user approves. It never submits a form.

## Use

1. Load this folder via **chrome://extensions** → Developer mode → **Load unpacked**.
2. Open the extension's **Details** page → **Extension options**, and add your profile.
3. Open an application page, click the extension, select **Scan current page**, review the proposed answers, then choose **Fill selected answers**.

The MVP supports visible standard text inputs, textareas, exact-match dropdown values, reviewed radio-button selections, and optional AI suggestions. It does not yet handle uploads, checkboxes, custom widgets, or multi-page navigation.

## Optional AI suggestions with Ollama (free and local)

Install Ollama and download a local model. This project defaults to `qwen3:4b`, which is already downloaded on this computer. No OpenAI key or paid API is required.

Start Ollama if it is not already running, then run the local bridge:

```powershell
ollama serve
node ai-server.js
```

If `ollama serve` says that Ollama is already running, leave it running and start only `node ai-server.js` in another PowerShell window. To use a different downloaded model, run `$env:OLLAMA_MODEL="model-name"` before `node ai-server.js`.

Reload the extension after this update, add truthful project and incident details under **Experience evidence for AI drafts**, scan a form, then click the AI button. The service sends only unanswered non-sensitive questions and that experience evidence to the local Ollama model. Every response remains editable and requires your approval before filling.
