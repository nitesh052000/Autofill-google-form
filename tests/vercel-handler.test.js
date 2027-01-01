import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/suggest.js";

function createResponse() {
  return {
    headers: {},
    status: undefined,
    body: undefined,
    writeHead(status, headers = {}) {
      this.status = status;
      Object.assign(this.headers, headers);
    },
    end(body = "") {
      this.body = body;
    },
  };
}

test("Vercel endpoint handles preflight for the configured extension origin", async t => {
  const originalVercel = process.env.VERCEL;
  const originalOrigin = process.env.EXTENSION_ORIGIN;
  process.env.VERCEL = "1";
  process.env.EXTENSION_ORIGIN = "chrome-extension://test-extension";
  t.after(() => {
    if (originalVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalVercel;
    if (originalOrigin === undefined) delete process.env.EXTENSION_ORIGIN;
    else process.env.EXTENSION_ORIGIN = originalOrigin;
  });

  const response = createResponse();
  await handler({
    method: "OPTIONS",
    headers: { origin: "chrome-extension://test-extension" },
  }, response);

  assert.equal(response.status, 204);
  assert.equal(response.headers["Access-Control-Allow-Origin"], "chrome-extension://test-extension");
  assert.equal(response.headers["Access-Control-Allow-Methods"], "POST, OPTIONS");
});

test("Vercel endpoint does not allow an unconfigured extension origin", async t => {
  const originalVercel = process.env.VERCEL;
  const originalOrigin = process.env.EXTENSION_ORIGIN;
  process.env.VERCEL = "1";
  process.env.EXTENSION_ORIGIN = "chrome-extension://trusted-extension";
  t.after(() => {
    if (originalVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalVercel;
    if (originalOrigin === undefined) delete process.env.EXTENSION_ORIGIN;
    else process.env.EXTENSION_ORIGIN = originalOrigin;
  });

  const response = createResponse();
  await handler({
    method: "OPTIONS",
    headers: { origin: "chrome-extension://other-extension" },
  }, response);

  assert.equal(response.status, 204);
  assert.equal(response.headers["Access-Control-Allow-Origin"], undefined);
});

test("Vercel endpoint returns Gemini suggestions for POST requests", async t => {
  const originalVercel = process.env.VERCEL;
  const originalOrigin = process.env.EXTENSION_ORIGIN;
  const originalApiKey = process.env.GEMINI_API_KEY;
  const originalModel = process.env.GEMINI_MODEL;
  const originalFetch = globalThis.fetch;
  process.env.VERCEL = "1";
  process.env.EXTENSION_ORIGIN = "chrome-extension://test-extension";
  process.env.GEMINI_API_KEY = "test-key";
  process.env.GEMINI_MODEL = "gemini-test";
  globalThis.fetch = async (_url, options) => {
    assert.equal(options.headers["x-goog-api-key"], "test-key");
    return new Response(JSON.stringify({
      candidates: [{
        content: {
          parts: [{
            text: JSON.stringify({
              suggestions: [{
                id: "q1",
                answer: "I have used JavaScript.",
                status: "ready",
                evidence: "Skills",
              }],
            }),
          }],
        },
      }],
    }), { status: 200 });
  };
  t.after(() => {
    if (originalVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalVercel;
    if (originalOrigin === undefined) delete process.env.EXTENSION_ORIGIN;
    else process.env.EXTENSION_ORIGIN = originalOrigin;
    if (originalApiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalApiKey;
    if (originalModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = originalModel;
    globalThis.fetch = originalFetch;
  });

  const response = createResponse();
  await handler({
    method: "POST",
    headers: { origin: "chrome-extension://test-extension" },
    body: {
      questions: [{ id: "q1", label: "Describe your JavaScript experience." }],
      profile: { skills: "JavaScript" },
    },
  }, response);

  assert.equal(response.status, 200);
  assert.equal(response.headers["Access-Control-Allow-Origin"], "chrome-extension://test-extension");
  assert.deepEqual(JSON.parse(response.body).suggestions[0], {
    id: "q1",
    answer: "I have used JavaScript.",
    status: "ready",
    evidence: "Skills",
  });
});
