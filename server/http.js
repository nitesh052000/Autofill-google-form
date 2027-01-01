export function corsHeaders(request) {
  const origin = request.headers.origin || "";
  const configuredOrigin = process.env.EXTENSION_ORIGIN?.trim();
  const originAllowed =
    origin.startsWith("chrome-extension://") &&
    (!process.env.VERCEL || origin === configuredOrigin);
  return originAllowed
    ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" }
    : {};
}

export function sendJson(request, response, status, body) {
  response.writeHead(status, {
    "Content-Type": "application/json",
    ...corsHeaders(request),
  });
  response.end(JSON.stringify(body));
}
