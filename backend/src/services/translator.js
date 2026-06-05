"use strict";

async function translateWithMock(segment) {
  return segment.target;
}

async function translateWithOpenAI({ text, context, config }) {
  if (!config.openai.apiKey) {
    throw new Error("OPENAI_API_KEY is required for the OpenAI translation adapter.");
  }

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.openai.apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: config.openai.translateModel,
      input: [
        {
          role: "system",
          content: "Translate English speech subtitles into natural Simplified Chinese. Preserve technical terms such as Kubernetes, CPU cache, ASR, WebSocket, and SSE."
        },
        {
          role: "user",
          content: JSON.stringify({ context, text })
        }
      ]
    })
  });

  if (!response.ok) {
    throw new Error(`OpenAI translation failed with HTTP ${response.status}`);
  }

  const payload = await response.json();
  return payload.output_text || "";
}

module.exports = { translateWithMock, translateWithOpenAI };
