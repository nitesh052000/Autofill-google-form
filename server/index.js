import http from "node:http";
import { loadLocalEnv } from "./config.js";
import { corsHeaders, sendJson } from "./http.js";
import { suggest } from "./suggest.js";

const PORT = 8787;
const MAX_BODY_BYTES = 120_000;

loadLocalEnv();

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    let tooLarge = false;
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      if (tooLarge) return;
      body += chunk;
      if (Buffer.byteLength(body, "utf8") > MAX_BODY_BYTES) {
        tooLarge = true;
        reject(new Error("Request is too large."));
      }
    });
    request.on("end", () => {
      if (tooLarge) return;
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("Invalid JSON request."));
      }
    });
    request.on("error", reject);
  });
}

http
  .createServer(async (request, response) => {
    if (request.method === "OPTIONS") {
      response.writeHead(204, {
        ...corsHeaders(request),
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
      });
      response.end();
      return;
    }
    if (request.method !== "POST" || request.url !== "/suggest") {
      return sendJson(request, response, 404, { error: "Not found." });
    }
    try {
      sendJson(request, response, 200, await suggest(await readJson(request)));
    } catch (error) {
      const message = error.message || "Unable to generate suggestions.";
      console.error(
        `[${new Date().toISOString()}] AI suggestion failed: ${message}`,
      );
      sendJson(request, response, 400, { error: message });
    }
  })
  .listen(PORT, "127.0.0.1", () => {
    console.log(`Local AI server listening on http://127.0.0.1:${PORT}`);
  });
