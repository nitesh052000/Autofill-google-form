# Privacy Policy

**Job Application Filler** stores the user's profile, education entries, and optional resume locally in Chrome using `chrome.storage.local`. This data is not sent to a remote service by the extension.

The optional AI feature sends unanswered, non-sensitive form labels and the user's skills, project, and experience evidence to a local service running on `127.0.0.1:8787`. That service forwards the request to Gemini using a server-side API key. The selected evidence therefore leaves the user's computer and is processed by Google under the Gemini API terms and privacy practices. Education information and resumes are not included in AI requests.

For troubleshooting, the local service logs sanitized question labels and choices, along with the answers returned by Gemini, in its terminal. These logs remain on the user's computer and are not sent to the developer.

The extension does not submit application forms. It fills only fields selected by the user.

The developer receives no profile, resume, form, or AI request data.
