"use strict";

const config = {
  port: Number(process.env.PORT || 5178),
  demoTickMs: Number(process.env.DEMO_TICK_MS || 1350),
  revisionWindow: Number(process.env.REVISION_WINDOW || 4),
  aiProvider: process.env.AI_PROVIDER || "mock",
  openai: {
    apiKey: process.env.OPENAI_API_KEY || "",
    transcribeModel: process.env.OPENAI_TRANSCRIBE_MODEL || "gpt-4o-mini-transcribe",
    translateModel: process.env.OPENAI_TRANSLATE_MODEL || "gpt-4o-mini"
  }
};

module.exports = { config };
