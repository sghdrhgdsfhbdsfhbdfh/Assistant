"use strict";

const fs = require("fs");
const path = require("path");

function loadDotEnv(filePath = path.resolve(__dirname, "..", "..", ".env")) {
  if (!fs.existsSync(filePath)) {
    return;
  }

  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) {
      continue;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim().replace(/^["']|["']$/g, "");
    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function readNumber(name, fallback, options = {}) {
  const raw = process.env[name];
  const value = raw === undefined || raw === "" ? fallback : Number(raw);
  const min = options.min ?? Number.NEGATIVE_INFINITY;
  const max = options.max ?? Number.POSITIVE_INFINITY;

  if (!Number.isFinite(value) || value < min || value > max) {
    throw new Error(`${name} must be a number between ${min} and ${max}.`);
  }

  return value;
}

loadDotEnv();

const config = {
  port: readNumber("PORT", 5178, { min: 1, max: 65535 }),
  demoTickMs: readNumber("DEMO_TICK_MS", 1350, { min: 250, max: 10000 }),
  liveTickMs: readNumber("LIVE_TICK_MS", 1250, { min: 250, max: 10000 }),
  revisionWindow: readNumber("REVISION_WINDOW", 4, { min: 1, max: 12 }),
  maxAudioBytes: readNumber("MAX_AUDIO_BYTES", 20 * 1024 * 1024, { min: 1024, max: 100 * 1024 * 1024 }),
  allowedOrigin: process.env.ALLOWED_ORIGIN || "*",
  aiProvider: process.env.AI_PROVIDER || "mock",
  openai: {
    apiKey: process.env.OPENAI_API_KEY || "",
    transcribeModel: process.env.OPENAI_TRANSCRIBE_MODEL || "gpt-4o-mini-transcribe",
    translateModel: process.env.OPENAI_TRANSLATE_MODEL || "gpt-4o-mini"
  }
};

module.exports = { config };
