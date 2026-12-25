export async function generateContent({ apiKey, model, systemInstruction, userContent }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const requestBody = {
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: "user", parts: [{ text: userContent }] }],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 1500,
      responseMimeType: "application/json"
    }
  };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60_000);
  let response;
  let responseJson;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal
    });
    responseJson = await response.json();
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) throw new Error(responseJson.error?.message || "Gemini request failed.");
  const candidate = responseJson.candidates?.[0];
  const content = candidate?.content?.parts?.map(part => part.text || "").join("").trim();
  if (!content) {
    const reason = candidate?.finishReason ? ` (finish reason: ${candidate.finishReason})` : "";
    throw new Error(`Gemini did not return usable structured output${reason}.`);
  }
  const jsonText = content.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const result = JSON.parse(jsonText);
  if (!Array.isArray(result.suggestions)) throw new Error("Gemini returned an invalid suggestions list.");
  return result;
}
