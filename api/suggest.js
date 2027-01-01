import { corsHeaders, sendJson } from "../server/http.js";
import { suggest } from "../server/suggest.js";

export default async function handler(request, response) {
  if (request.method === "OPTIONS") {
    response.writeHead(204, {
      ...corsHeaders(request),
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
    });
    response.end();
    return;
  }

  if (request.method !== "POST") {
    sendJson(request, response, 405, { error: "Method not allowed." });
    return;
  }

  try {
    sendJson(request, response, 200, await suggest(request.body));
  } catch (error) {
    const message = error.message || "Unable to generate suggestions.";
    console.error(`[${new Date().toISOString()}] AI suggestion failed: ${message}`);
    sendJson(request, response, 400, { error: message });
  }
}
