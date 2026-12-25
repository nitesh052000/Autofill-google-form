import test from "node:test";
import assert from "node:assert/strict";
import { generateContent } from "../server/gemini-provider.js";

test("sends structured JSON requests to Gemini without exposing the key in the URL", async t => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async (url, options) => {
    assert.match(String(url), /models\/gemini-test:generateContent$/);
    assert.equal(new URL(url).search, "");
    assert.equal(options.headers["x-goog-api-key"], "test-key");
    const requestBody = JSON.parse(options.body);
    assert.equal(requestBody.generationConfig.responseMimeType, "application/json");
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: '{"suggestions":[]}' }] } }]
    }), { status: 200 });
  };

  const result = await generateContent({
    apiKey: "test-key",
    model: "gemini-test",
    systemInstruction: "Return JSON.",
    userContent: "Test prompt."
  });
  assert.deepEqual(result, { suggestions: [] });
});

test("surfaces Gemini API errors", async t => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async () => new Response(JSON.stringify({
    error: { message: "API access is disabled." }
  }), { status: 403 });

  await assert.rejects(
    generateContent({ apiKey: "test-key", model: "gemini-test", systemInstruction: "", userContent: "" }),
    /API access is disabled/
  );
});
